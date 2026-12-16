import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync('src/app.js','utf8');
const source=script.slice(script.indexOf('function setupMotion(){'),script.indexOf('renderCategories();render();setupMotion();'))+'\nsetupMotion();';
function setup({reduce=false,saveData=false}={}){
  const mediaEvents={},docEvents={},videos=[],buttons={},observers=[];
  for(const id of ['hero-motion','technology-motion','fashion-motion']){
    const handlers={},classes=new Set(),attrs={'aria-label':id+' reel'};
    const video={id,dataset:{src:'/motion/'+id.split('-')[0]+'.mp4'},paused:true,ended:false,src:'',
      getAttribute(k){return k==='src'?this.src:attrs[k]},addEventListener(k,fn){handlers[k]=fn},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},
      async play(){this.paused=false;handlers.playing?.()},pause(){this.paused=true;handlers.pause?.()},error(){handlers.error?.()},classes};
    const parts={'.motion-control-label':{textContent:''},'.motion-control-icon':{textContent:''}};
    const button={parts,querySelector(k){return parts[k]},setAttribute(k,v){this[k]=v},addEventListener(k,fn){this[k]=fn},disabled:false};
    videos.push(video);buttons[id]=button;
  }
  const document={hidden:false,querySelectorAll(){return videos},querySelector(s){return buttons[s.split('"')[1]]},addEventListener(k,fn){docEvents[k]=fn}};
  const media={matches:reduce,addEventListener(k,fn){mediaEvents[k]=fn}};
  const window={matchMedia:()=>media};
  class IntersectionObserver{constructor(fn){this.fn=fn;observers.push(this)}observe(){}}
  const navigator={connection:{saveData}};
  runInNewContext(source,{window,document,navigator,IntersectionObserver,Array,console});
  return {videos,buttons,media,docEvents,mediaEvents,document,inView(i,visible=true){observers[0].fn([{target:videos[i],isIntersecting:visible,intersectionRatio:visible?1:0}])}};
}
let a=setup();assert.equal(a.videos[0].src,'');a.inView(0);assert.equal(a.videos[0].paused,false);assert.equal(a.buttons['hero-motion'].parts['.motion-control-label'].textContent,'Pause motion');assert(a.videos[0].classes.has('motion-active'));assert.equal(a.videos[1].src,'');
a.buttons['hero-motion'].click();assert(a.videos[0].paused);a.inView(0,false);a.inView(0);assert(a.videos[0].paused);a.buttons['hero-motion'].click();assert(!a.videos[0].paused);a.inView(0,false);assert(a.videos[0].paused);
a.inView(1);assert(!a.videos[1].paused);a.document.hidden=true;a.docEvents.visibilitychange();assert(a.videos[1].paused);a.document.hidden=false;a.docEvents.visibilitychange();assert(!a.videos[1].paused);a.videos[1].error();assert(a.buttons['technology-motion'].disabled);assert(!a.videos[1].classes.has('motion-active'));
let b=setup({reduce:true});b.inView(0);assert.equal(b.videos[0].src,'');b.buttons['hero-motion'].click();assert(!b.videos[0].paused);
let c=setup({saveData:true});c.inView(0);assert.equal(c.videos[0].src,'');c.buttons['hero-motion'].click();assert(!c.videos[0].paused);
console.log('PASS lazy video autoplay, manual pause/play, viewport pause, background pause, reduced motion, data saver and fallback');
