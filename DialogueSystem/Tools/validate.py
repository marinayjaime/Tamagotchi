"""Portable validation of the delivered catalogue and all 360,000 concrete corpus lines."""
from pathlib import Path
import gzip, hashlib, json, re, unicodedata
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
cat=json.loads((ROOT/"Sources/NidoDialogue/Resources/catalog.es.json").read_text())
world=json.loads((ROOT/"Sources/NidoDialogue/Resources/worlds.es.json").read_text())
stats=json.loads((ROOT/"Corpus/stats.json").read_text())
stages=cat["stages"]; topics={t["id"]:t for t in cat["topics"]}
assert len(topics)==133 and len(stages)==9 and len(cat["archetypes"])==14
assert all(x in topics for x in cat["events"]+cat["archetypes"])
assert all(t["family"] in cat["closers"] for t in topics.values())
assert len(cat["riddleAnswers"])==len(topics["riddle"]["mature"])
assert all(t["minStage"] in stages for t in topics.values())
assert len(world["biomes"])==8 and len({b["id"] for b in world["biomes"]})==8
assert {x["id"] for x in world["lineages"]}=={"brumal","nacar","lucero"}
assert all(set(b["chapters"])==set(stages[3:]) for b in world["biomes"])
assert all(len(b["childDialogue"])>=6 and len(b["matureDialogue"])>=8 for b in world["biomes"])
assert len(world["intro"])==3
assert len(cat["stories"])==12 and all(s["begin"] and s["middle"] and s["endA"]!=s["endB"] for s in cat["stories"])
assert len({s["id"] for s in cat["stories"]})==len(cat["stories"])
assert sum(t["rare"] for t in topics.values())==11
assert all(t["requirements"] for t in topics.values() if t["rare"])
assert sum(t["once"] and t["rare"] for t in topics.values())==10
assert topics["memory_anniversary"]["rare"] and not topics["memory_anniversary"]["once"]
assert all(t["requirements"] for t in topics.values() if t["id"].startswith("memory_"))
assert all(t["requirements"] and f'action:{t["suggestion"]}' in t["requirements"] for t in topics.values() if t["id"].startswith("suggest_") and t["suggestion"])
assert all(not t["mature"] for t in [topics["hatch"],topics["egg_warm"]])
cores=sum(len(t[key]) for t in topics.values() for key in ["baby","child","mature","teen","veteran"])
assert cores==stats["authoredCoreLines"]
for t in topics.values():
    for key in ["baby","child","mature","teen","veteran"]:
        for line in t[key]:
            assert set(re.findall(r"\{(\w+)\}",line)).issubset(t["tokens"])
            assert "\n" not in line
# Enumerate corpus and inspect complete content, not just manifest.
seen=set();count=0;lengths=Counter()
for sh in stats["shards"]:
    p=ROOT/"Corpus"/sh["file"]
    assert hashlib.sha256(p.read_bytes()).hexdigest()==sh["sha256"]
    assert p.stat().st_size==sh["bytes"]
    shard_count=0
    with gzip.open(p,"rt",encoding="utf-8") as f:
        for line in f:
            line=line.rstrip("\n")
            normalized=unicodedata.normalize("NFC",line).casefold()
            assert normalized and normalized not in seen, line
            assert not re.search(r"\{\w+\}",line), line
            seen.add(normalized);shard_count+=1
            lengths[len(line)//50*50]+=1
    assert shard_count==sh["lines"]
    count+=shard_count
assert count==stats["uniqueConcreteLines"]==360000
assert sum(stats["byStage"].values())==sum(stats["byIntent"].values())==count
out=dict(status="PASS",uniqueConcreteLines=count,authoredCoreLines=cores,topics=len(topics),lifeStages=len(stages),archetypes=len(cat["archetypes"]),stories=len(cat["stories"]),rareDiscoveries=sum(t["rare"] for t in topics.values()),onceOnlyEasterEggs=sum(t["rare"] and t["once"] for t in topics.values()),biomes=len(world["biomes"]),biomeDialogueLines=sum(len(b["childDialogue"])+len(b["matureDialogue"])+len(b["chapters"]) for b in world["biomes"]),prologuePages=len(world["intro"]),checks=["gzip integrity","sha256 and byte count","global NFC/casefold uniqueness","no unresolved placeholders","manifest totals","topic references and age gates","memory/rare/action requirements","story branch structure","biome and chapter coverage"],swiftTestsExecuted=False,swiftTestsReason="Swift/Xcode not available in this execution environment; run swift test and Xcode before integration.")
(ROOT/"Corpus/validation.json").write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
print(json.dumps(out,ensure_ascii=False,indent=2))
