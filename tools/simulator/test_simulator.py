import simulator as s

def test_week():
    rows=list(s.week('x'))
    assert len(rows)==30250
    assert len(set(r['event_id'] for r in rows))==30230
    assert len(set(r['event_id'] for r in rows if r['device_id']=='B'))==10080
    assert all(r['device_id']=='B' for r in rows[-20:])
    unique=rows[:-20]
    assert sum(a['recorded_at']>b['recorded_at'] for a,b in zip(unique,unique[1:]))==5
    assert rows==list(s.week('x',93))
    assert not any(r['device_id']=='C' and '2027-01-05T20:00:00Z'<=r['recorded_at']<'2027-01-05T20:10:00Z' for r in rows)

def test_replay():
    clock=s.Clock()
    assert clock.advance(2)==0
    clock.speed=60
    assert clock.advance(3)==3
    clock.speed=0
    assert clock.advance(1)==3
    assert len(list(s.week('r',minutes=clock.minute)))==9

def test_thermal():
    def simulate(seed):
        return list(s.week('r',seed,'realistic',1100))
    assert simulate(42)==simulate(42)
    assert simulate(42)!=simulate(41)
    assert len(set(r['power_avg_w'] for r in simulate(42)))>30
