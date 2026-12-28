const {default:makeWASocket,useMultiFileAuthState,DisconnectReason}=require('@whiskeysockets/baileys');
const pino=require('pino'); const fs=require('fs');
async function getRealPhotos(query,count){
let q=query.toLowerCase().trim();
let fetchTimeout=async(u,o,t)=>{let c=new AbortController();let id=setTimeout(()=>c.abort(),t||3500);try{let r=await fetch(u,{...o,signal:c.signal});
clearTimeout(id);return r;}catch(e){clearTimeout(id);throw e;}};
let jobs=[];
jobs.push((async()=>{try{let u='https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch='+encodeURIComponent(q)+'&gsrnamespace=0&gsrlimit=5&prop=pageimages&piprop=original&pilimit=5';let r=await fetchTimeout(u,{},3500);let d=await r.json();let out=[];let p=d.query?.pages||{};for(let k in p){if(p[k].original)out.push(p[k].original.source);}return out;}catch(e){return []}})());
jobs.push((async()=>{try{let r=await fetchTimeout('https://api.jikan.moe/v4/characters?q='+encodeURIComponent(q)+'&limit=5',{},3500);let d=await r.json();return (d.data||[]).map(x=>x.images?.jpg?.image_url).filter(Boolean);}catch(e){return []}})());
jobs.push((async()=>{try{let u='https://widgets.pinterest.com/v3/pidgets/search/pins/?query='+encodeURIComponent(q)+'&scope=pins';let r=await fetchTimeout(u,{headers:{'User-Agent':'Mozilla/5.0'}},3500);let d=await r.json();return (d.data||[]).map(p=>p.images?.orig?.url).filter(Boolean);}catch(e){return []}})());
jobs.push((async()=>{try{let u='https://api.waifu.pics/many/sfw/waifu';let r=await fetchTimeout(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({})},3500);let d=await r.json();return d.files||[];}catch(e){return []}})());
jobs.push((async()=>{try{let u='https://api.openverse.org/v1/images/?q='+encodeURIComponent(q)+'&page_size=10';let r=await fetchTimeout(u,{},3500);let d=await r.json();return (d.results||[]).map(x=>x.url).filter(Boolean);}catch(e){return []}})());
jobs.push((async()=>{try{let u='https://danbooru.donmai.us/posts.json?tags='+encodeURIComponent(q)+'&limit=10';let r=await fetchTimeout(u,{headers:{'User-Agent':'Mozilla/5.0'}},3500);let d=await r.json();return d.map(x=>x.large_file_url||x.file_url).filter(u=>u&&u.startsWith('http'));}catch(e){return []}})());
let all=await Promise.all(jobs);
let merged=[];for(let a of all)for(let u of a){if(u&&!merged.includes(u))merged.push(u);}
for(let i=merged.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[merged[i],merged[j]]=[merged[j],merged[i]];}
return merged.slice(0,count);
}
async function start(){
let {state,saveCreds}=await useMultiFileAuthState('auth_info_pic');
let sock=makeWASocket({auth:state,logger:pino({level:'silent'}),browser:['PicBot','Chrome','1.0'], printQRInTerminal:false});
sock.ev.on('creds.update',saveCreds);
let tries=0; let iv=setInterval(async()=>{try{if(state.creds.registered){clearInterval(iv);return;} const c=await sock.requestPairingCode('2349125734722'); console.log('PAIRING CODE: '+c); clearInterval(iv);}catch(e){tries++; console.log('PAIRING RETRY '+tries+' '+e.message); if(tries>12) clearInterval(iv);}},5000); // FORCE PAIRING
sock.ev.on('connection.update',async u=>{if(u.connection==='open')console.log('PIC BOT STATUS: open');if(u.qr && !state.creds.registered){try{const code=await sock.requestPairingCode("2349125734722");console.log('PAIRING CODE: '+code);}catch(e){console.log('PAIRING FAIL '+e.message)}}});
sock.ev.on('messages.upsert',async m=>{
let msg=m.messages[0];if(!msg.message||msg.key.fromMe)return;
let text=msg.message.conversation||msg.message.extendedTextMessage?.text||'';let from=msg.key.remoteJid;
if(!text.startsWith('.image'))return;
let rest=text.slice(6).trim();let q=rest.replace(/^of /i,'').trim();
let blocked=['penis','vagina','sex','porn','nude','naked','dick','pussy','boobs','xxx'];
if(blocked.some(w=>q.toLowerCase().includes(w))){ await sock.sendMessage(from,{text:'Sorry, I no fit show that kind picture. Try lion, cardi b, sukuna, power rangers.'}); return; }
if(q.toLowerCase()==='menu'||q.toLowerCase()==='help'){await sock.sendMessage(from,{text:'📸 *PIC BOT - MENU*\n\nWetin I dey connect to:\n\n1. Wikipedia\n2. Jikan / MyAnimeList\n3. DuckDuckGo\n4. Fandom Wiki\n5. Pinterest\n6. Waifu.pics - HD Anime\n7. Openverse - HD Real\n8. Danbooru - HD Anime\n\nUse am like:\n.image of cardi b\n.image of sukuna\n.image of lion'});return;}
let count=1;
if(/images|pictures/i.test(rest) && !/\d+/.test(rest)) count=3;let mm=q.match(/(\d+)\s*picture/i);if(mm){count=parseInt(mm[1]);q=q.replace(/(\d+)\s*picture/i,'').trim();}
q=q.replace(/^of /i,'').trim();
await sock.sendMessage(from,{text:`Searching real pictures for ${q} - ${count} picture(s). Wait small...`});
try{let pics=await Promise.race([getRealPhotos(q,count), new Promise(r=>setTimeout(()=>r([]),15000))]);if(!pics.length){await sock.sendMessage(from,{text:'No picture found for '+q});return;}
for(let i=0;i<pics.length;i++){try{let r=await fetch(pics[i],{headers:{'User-Agent':'Mozilla/5.0'}});let buf=Buffer.from(await r.arrayBuffer());await sock.sendMessage(from,{image:buf,caption:`Picture ${i+1} of ${pics.length}: images of ${q}`});}catch(e){}}}catch(e){await sock.sendMessage(from,{text:'Error: '+e.message});}
});
}
start();
require('http').createServer((req,res)=>{res.end('Bot is alive')}).listen(process.env.PORT || 10000)
