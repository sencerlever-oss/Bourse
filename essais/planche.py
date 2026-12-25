import os,sys; from PIL import Image
d=os.path.dirname(os.path.abspath(__file__))+'/vues/'
I=[Image.open(d+f'w-{x}.png') for x in ['grand-hausse','moyen-hausse','moyen-baisse','carre','carre-baisse','haut','mini','bandeau','sans-ligne','ferme','neuf','neuf-bandeau']]+[Image.open(d+f'j-{x}.png') for x in ['hausse','baisse','plat','suivi']]
S=Image.new('RGB',(3100,4200),(120,130,140)); x=y=20; h=0
for i in I:
    if x+i.width>3090: x=20;y+=h+20;h=0
    S.paste(i,(x,y),i); x+=i.width+20; h=max(h,i.height)
S.crop((0,0,3100,y+h+20)).resize((1550,(y+h+20)//2)).save(d+'planche.png')
