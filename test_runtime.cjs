// Deterministic rules tests, with DOM/canvas stand-ins. Does not certify browser rendering.
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/stillwater.html','utf8');
const script=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function newPage(store={}){
const noop=()=>{},elements={};
function element(id){return elements[id]??={textContent:'',innerHTML:'',style:{},dataset:{},classList:{toggle:noop},addEventListener:noop,setAttribute:noop,focus:noop,click:noop,setPointerCapture:noop,getBoundingClientRect:()=>({width:1200,height:800}),getContext:()=>new Proxy({measureText:text=>({width:7*text.length}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop}),tagName:'DIV'};}
const delegatedClicks=[];
const doc={body:element('body'),getElementById:element,querySelectorAll:()=>[],addEventListener:(type,listener)=>{if(type==='click')delegatedClicks.push(listener);},hidden:false,activeElement:{tagName:'BODY'}};
const clickButton=dataset=>delegatedClicks.forEach(listener=>listener({target:{closest:()=>({dataset})}}));
const sandbox={document:doc,window:{addEventListener:noop},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},ResizeObserver:class{observe(){}},devicePixelRatio:1,requestAnimationFrame:noop,setInterval:noop,setTimeout:noop,clearTimeout:noop,console,Blob,URL,confirm:()=>true,clickButton};
vm.createContext(sandbox);vm.runInContext(script,sandbox);
return s=>vm.runInContext(s,sandbox);
}
module.exports=newPage;
