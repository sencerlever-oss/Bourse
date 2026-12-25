from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
for f,w in (('titre',700),('texte',600)):
    t=TTFont(f'assets/{f}.woff2'); ax={a.axisTag:(a.minValue,a.defaultValue,a.maxValue) for a in t['fvar'].axes}
    loc={k:v[1] for k,v in ax.items()}; loc['wght']=w
    t=instantiateVariableFont(t,loc); t.flavor=None; t.save(f'assets/{f}.ttf'); c=t.getBestCmap()
    print(f,ax,[hex(x) for x in (0x2212,0x20ac,0xa0,0x202f,0xe9,0x2013) if x not in c])
