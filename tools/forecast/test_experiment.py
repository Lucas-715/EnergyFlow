from experiment import features, episodes, score, generate

def test_past_only():
    rows, labels = generate(42)
    assert len(rows) == 2016
    assert min(labels) >= 1680
    x = features(rows, 1900)
    rows[1900]["energy"] = 100
    assert features(rows, 1900) == x

def test_one_match_per_episode():
    assert episodes([1, 2, 4]) == [(1, 3), (4, 5)]
    assert score([1, 2, 3], [1, 3]) == (1, 2, 1)
