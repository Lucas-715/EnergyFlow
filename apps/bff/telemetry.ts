import { metrics, trace, SpanStatusCode, context } from "@opentelemetry/api";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
const enabled = process.env.FLOW_OTEL === "1";
if (enabled) {
  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || "energyflow",
    traceExporter: new OTLPTraceExporter(),
    metricReaders: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter(),
        exportIntervalMillis: 5000,
      }),
    ],
  });
  sdk.start();
}
const meter = metrics.getMeter("energyflow");
export const counts = meter.createCounter("energyflow.readings");
export const latency = meter.createHistogram("energyflow.duration", {
  unit: "ms",
});
export const lag = meter.createHistogram("energyflow.queue_lag", {
  unit: "ms",
});
const failures = meter.createCounter("energyflow.failures");
export async function measure<T>(
  name: string,
  action: () => Promise<T>,
  parent = context.active(),
) {
  if (!enabled) return action();
  return trace
    .getTracer("energyflow")
    .startActiveSpan(name, {}, parent, async (span) => {
      const start = performance.now();
      try {
        return await action();
      } catch (e) {
        span.setStatus({ code: SpanStatusCode.ERROR });
        failures.add(1, { name });
        throw e;
      } finally {
        const ms = performance.now() - start;
        latency.record(ms, { name });
        console.log(
          JSON.stringify({
            name,
            ms: Math.round(ms),
            trace_id: span.spanContext().traceId,
          }),
        );
        span.end();
      }
    });
}
