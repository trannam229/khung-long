import json
beds={"river":"stream/river","brook":"stream/brook","jungle":"jungle/night","birds":"forest/morning","trees":"wind/trees","open":"wind/open","mountain":"wind/mountain","window":"wind/window","gale":"wind/gale","rocks":"waves/rocks","sand":"waves/sand","crickets":"night/crickets","quake":"rumble/quake","fire":"fire/large","camp":"fire/camp"}
shots={"lion":("lion/roar",3),"bear":("bear/growl",3),"elephant":("elephant/trumpet",3),"moo":("cow/moo",3),"donkey":("donkey/bray",2),"neigh":("horse/neigh",3),"oink":("pig/oink",4),"hiss":("cat/hiss",3),"crow":("crow/caw",5),"geese":("geese/honk",3),"monkey":("monkey/screech",2),"goat":("goat/bleat",2),"purr":("cat/purr",2),"snore":("snore/person",2),"yawn":("yawn/person",2),"owl":("owl/hoot",2),"frog":("frog/croak",3),"scream":("scream/person",1),
"cape":("whoosh_big/cape",3),"flag":("cloth/flag",3),"cloth":("whoosh/cloth",4),"rustle":("cloth/rustle",3),"wings":("wings/flap",2),"wdeep":("whoosh/deep",2),"wheavy":("whoosh/heavy",2),"wair":("whoosh/airy",2),"wspin":("whoosh/spin",1),
"door":("door/creak",4),"floor":("floor/creak",4),"leather":("leather/grab",4),"belt":("belt/buckle",3),
"sdirt":("land/dirt",4),"sleaf":("step/leaves",6),"smud":("step/mud",6),"slawn":("step/lawn",6),"heavy":("heavy_drop/floor",3),"landh":("land/heavy",2),"sack":("drop/sack",3),"body":("punch/body",3),
"splash":("splash/big",4),"plunge":("splash/plunge",4),"rock":("break/rock",5),"pebbles":("step/pebbles",3),"gravel":("step/gravel",3),"thunder":("thunder/distant",3),"roll":("thunder/roll",2),"twigs":("twigs/snap",4),"boil":("straw/bubbles",2),"drop":("water/drop",4),"treefall":("tree/fall",1),"explf":("explosion/far",2),
"knock":("knock/wood",3),"tock":("tock/wood",2),"hollow":("knock/hollow",3),"page":("next/page",2),"tamtam":("boom/wide",1),"gong":("gong/hit",1),"shine":("shine/air",1),"tom":("tom/floor",2),"kick":("kick/deep",1),"timp":("timpani/hit",1),"shaker":("shaker/tick",2)}
s=[]
for k,v in beds.items():
  for i in range(2): s.append(dict(name=f"{k}_{i}",sound=v,seed=i))
for k,(v,n) in shots.items():
  for i in range(n): s.append(dict(name=f"{k}_{i}",sound=v,seed=i))
for inst,notes in {"harp":["D3","A3","C4","D4","E4","F4","G4","A4","C5","D5","E5","A5"],"felt_piano":["C3","D3","F3","G3","A3","C4","D4","E4","F4","A4"],"marimba":["D3","A3","D4","F4","G4","A4","C5","D5","A5","D6"]}.items():
  for n in notes: s.append(dict(name=f"{inst}_{n}",sound="note/"+inst,pitch=n))
import sys
n=int(sys.argv[1]);
for i in range(n): json.dump({"sounds":s[i::n]},open(f"assets-src/work/audio/spec{i}.json","w"))
print(len(s))
