import json,asyncio
from playwright.async_api import async_playwright
P=json.load(open('/tmp/pages.json'))
wt=open('/home/claude/microsoft/msfs-avionics-mirror/src/workingtitle-instruments-g1000/html_ui/MFD/WTG1000_MFD.css').read()
src=open('/home/claude/sr22t-custom/src/26-sr22t-map-overlays.js').read()
font="@font-face{font-family:Roboto-Bold;src:local('Roboto Bold'),local('Roboto');font-weight:400}"
def page(inner): return f"<html><style>{font}body{{margin:0;background:#333}}.wrap{{position:relative;width:876px;height:734px;background:#000;overflow:hidden;font-family:Roboto;font-weight:700}}{P['style']}.sr22t-page,.sr22t-page *{{font-family:Roboto!important;font-weight:700!important}}</style><div class=wrap>{inner}</div></html>"
vsd=f"""<html><style>body{{margin:0;background:#000}}canvas{{display:block;margin-bottom:8px}}</style><canvas id=a width=876 height=200></canvas><canvas id=b width=876 height=200></canvas><canvas id=c width=876 height=200></canvas><canvas id=r width=876 height=734 style="background:#223"></canvas><script>
const SR22T_CFG={{}},isMfdContext=true,persistWriteRaw=()=>{{}},persistReadRaw=()=>'',simNum=()=>0,sdk={{MathUtils:{{clamp:(v,a,b)=>Math.min(b,Math.max(a,v))}}}};
const oc=CanvasRenderingContext2D.prototype,d0=Object.getOwnPropertyDescriptor(oc,'font');Object.defineProperty(oc,'font',{{set(v){{d0.set.call(this,'bold '+v.replace('Roboto-Bold','Roboto'))}},get(){{return d0.get.call(this)}}}});
{src}
const g=id=>document.getElementById(id).getContext('2d');
const legs=[{{name:'JUDDI',end:8,altitude:0,fpa:0}},{{name:'BRUTE',end:21,altitude:9000,fpa:3,constraint:{{altitude:9000,type:'below'}}}},{{name:'SUNGL',end:30,altitude:6500,fpa:2.6,constraint:{{altitude:6500,type:'above'}}}},{{name:'WONTU',end:36,altitude:4800,fpa:2.6,constraint:{{altitude:4800,type:'at'}}}},{{name:'FASTE',end:41,altitude:4000,fpa:0,level:true}},{{name:'RW17',end:46,altitude:3500,fpa:3}}];
const d={{altitude:12000,vs:0,gs:190,selectedAltitude:5000,mapRangeNm:25,vsdMode:'Auto',xtk:0.1,swath:4,legs}};
drawVsd(g('a'),876,200,d,buildVsdModel(d));
const e={{...d,altitude:7600,vs:-900,mapRangeNm:10,legs:legs.slice(2).map(l=>({{...l,end:l.end-24}}))}};drawVsd(g('b'),876,200,e,buildVsdModel(e));
const f={{...d,xtk:9,vs:700}};drawVsd(g('c'),876,200,f,buildVsdModel(f));
window.model=buildVsdModel(d);window.msgs=[buildVsdModel({{...d,vsdMode:'FPL',legs:[]}}).message,buildVsdModel({{...d,mapRangeNm:.5}}).message];
const proj={{project:(p,o)=>{{o[0]=438;o[1]=395;return o}},getProjectedResolution:()=>1/3440.065/2.4,getRotation:()=>0}};
window.fr=[fuelRing(35,17.5,200,45),fuelRing(10,17.5,200,45),fuelRing(35,0,200,45)];window.gl=glideRing(10000,100,20,270);
drawRings(g('r'),proj,{{lat:0,lon:0,fuel:fuelRing(20,17.5,140,45),toReserveMin:24,glide:gl}});
</script></html>"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await b.new_page(viewport={'width':876,'height':734})
    for n,k in (('cb','shot'),('fuel','fshot')):
      await pg.set_content(page(P[k]));await pg.wait_for_timeout(200);await pg.screenshot(path=f'/tmp/{n}.png')
      print(n,await pg.evaluate("[...document.querySelectorAll('.sr22t-col,.sr22t-page,.sr22t-cb,.sr22t-foot,.sr22t-adv')].filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().bottom>734).map(e=>e.className+':'+e.textContent.slice(0,30))"))
    pg.on('pageerror',lambda e:print('ERR',e))
    await pg.set_viewport_size({'width':876,'height':1360});await pg.set_content(vsd);await pg.wait_for_timeout(200);await pg.screenshot(path='/tmp/vsd.png')
    print(await pg.evaluate("JSON.stringify([model,msgs,fr,gl])"))
    await b.close()
asyncio.run(main())
