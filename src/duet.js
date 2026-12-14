// Offline challenge. Five 15-bit item references, then a 15-bit typo/bank check.
// The check is for accidental errors and content changes, not authentication.
const duetABC='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function duetDigits(n){return duetABC[(n>>>10)&31]+duetABC[(n>>>5)&31]+duetABC[n&31]}
function duetCode(items){
 if(!Array.isArray(items)||items.length!==5)return '';
 let body='',hash=0x811c9dc5;
 const used=new Set();
 for(const item of items){
  if(!item)return '';
  const {game,step}=item;
  if(!Number.isInteger(game)||game<0||game>=8192||!Number.isInteger(step)||step<0||step>3||
   !ringMaps.includes(ringData[game]?.[0])||!hasStep(game,step)||used.has(game))return '';
  used.add(game);
  const key=duetDigits(game*4+step);body+=key;
  const text=key+JSON.stringify(ringData[game]);
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
 }
 body+=duetDigits(hash^(hash>>>16));
 return 'Y4-'+body.match(/.{6}/g).join('-');
}
function duetParse(text){
 if(typeof text!=='string'||text.length>64||!/^[A-Za-z0-9 \t\r\n-]+$/.test(text))return null;
 const plain=text.replace(/[\s-]/g,'').toUpperCase();
 if(plain.length!==20||!plain.startsWith('Y4'))return null;
 let q=[];
 for(let i=2;i<17;i+=3){
  let n=0;
  for(const c of plain.slice(i,i+3)){
   const bits=duetABC.indexOf(c);if(bits===-1)return null;n=(n<<5)|bits;
  }
  q.push({game:n>>>2,step:n&3});
 }
 return duetCode(q).replaceAll('-','')===plain?q:null;
}
function duetDialog(prefill=''){
 if(!allowReview())return;
 // Generate from the complete bank, irrespective of either player's recent drills and stats.
 const code=duetParse(prefill)?prefill:duetCode(navQueue(false,-1,[]));
 if(!code)return toast('本机题库不足五题，暂时无法约战。');
 dialog('同题约战',`<div class="duetCard"><div class="duetHead">${craneMark(30)} 约点娘　/　双人练习</div>
 <h3>这一圈，你想站哪儿？</h3><p>转发题码，和队友按相同顺序猜五个圈。</p>
 <div class="duetSend"><input aria-label="本组题码" id="duetCode" value="${esc(code)}" readonly spellcheck="false">${btn('nav-duet-copy','复制题码','copy','soft sm')}</div>
 <div class="row">${btn('nav-duet-start',prefill?'再练这组':'我先开练','arrow','primary sm')}${btn('nav-duet','换五题','refresh','text sm')}</div></div>
 <label for="duetText" class="duetLabel">收到队友的题码？</label>
 <div class="duetSend"><input id="duetText" autocomplete="off" spellcheck="false" maxlength="64" placeholder="粘贴 Y4 开头的题码" aria-describedby="duetInfo">${btn('nav-duet-accept','接受挑战','compass','primary')}</div>
 <p id="duetInfo" role="status" class="hint">无需登录。两人各自在本机作答，题码不含账号和成绩。</p>`);
 const field=$('#duetText');
 field.addEventListener('input',()=>{field.removeAttribute('aria-invalid');$('#duetInfo').textContent='粘贴后按回车，或点击「接受挑战」。'});
 field.addEventListener('keydown',e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();duetStart(true)}});
}
async function duetCopy(){
 const field=$('#duetCode');if(!field||!duetParse(field.value))return;
 try{await api('copyChallenge',{code:field.value});toast('已复制题码，发给队友吧')}
 catch{if(field.isConnected){field.focus();field.select();toast('暂时无法写入剪贴板，按 Ctrl+C 复制已选题码。')}}
}
function duetStart(pasted){
 if(!allowReview())return;
 const field=$(pasted?'#duetText':'#duetCode');if(!field)return;
 const q=duetParse(field.value);
 if(!q){
  field.setAttribute('aria-invalid','true');field.focus();
  $('#duetInfo').textContent='题码无效或题库版本不一致。请使用同版跃点并复制完整题码。';return;
 }
 shut();ringCleanup();navSequence={repeat:false,code:duetCode(q),q,index:0,answers:[]};navLoad();
}
