(() => {
  "use strict";
  const KEY="levelup-local-v2", TZ="America/Rio_Branco";
  const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const defaultAttributes=[
    {id:"discipline",name:"Resiliência",description:"Capacidade de persistir e se recuperar",icon:"⌖"},
    {id:"strength",name:"Força",description:"Força física e capacidade muscular",icon:"✦"},
    {id:"intellect",name:"Intelecto",description:"Aprendizado, raciocínio e conhecimento",icon:"◈"},
    {id:"versatility",name:"Versatilidade",description:"Adaptação e variedade de habilidades",icon:"◎"},
    {id:"health",name:"Saúde",description:"Sono, alimentação e condicionamento",icon:"✚"},
    {id:"spirituality",name:"Espírito",description:"Valores, propósito e vida interior",icon:"✧"},
    {id:"damage",name:"Dano",description:"Aplicação eficaz da força: técnica, velocidade e precisão",icon:"⚔"}
  ];
  const defaultRanks=[
    {id:"rank-1",name:"Novato",level:1,description:"O início da jornada",icon:"◇"},
    {id:"rank-2",name:"Combatente",level:6,description:"Primeiros avanços consistentes",icon:"⚔"},
    {id:"rank-3",name:"Elite",level:11,description:"Disciplina consolidada",icon:"✦"},
    {id:"rank-4",name:"Supremo",level:21,description:"Alto domínio pessoal",icon:"❖"},
    {id:"rank-5",name:"Soberano",level:31,description:"Autoridade sobre a própria jornada",icon:"♛"},
    {id:"rank-6",name:"Monarca",level:41,description:"Excelência extraordinária",icon:"👑"},
    {id:"rank-7",name:"Monarca Absoluto",level:51,description:"O ápice da hierarquia",icon:"♕"}
  ];
  const fresh=()=>({player:"Jogador",attributes:defaultAttributes.map(x=>({...x})),ranks:defaultRanks.map(x=>({...x})),tasks:[],completions:{},history:[],rewards:[],redemptions:[],createdAt:today()});
  let state=load(),editingTask=null,editingAttribute=null,editingRank=null,pendingCompletionId=null;
  function load(){try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&Array.isArray(x.tasks))return normalizeProgress({...fresh(),...x});}catch(e){}return fresh();}
  function normalizeProgress(data){
    data.rewards = Array.isArray(data.rewards) ? data.rewards.map(({url, ...reward}) => reward) : [];
    data.redemptions = Array.isArray(data.redemptions) ? data.redemptions.map(({url, ...entry}) => entry) : [];
    for(const [id,previous] of [["discipline","Disciplina"],["spirituality","Espiritualidade"]]){
      const attribute=data.attributes.find(a=>a.id===id&&a.name===previous);
      const name=defaultAttributes.find(a=>a.id===id).name;
      if(!attribute||data.attributes.some(a=>a.name===name))continue;
      attribute.name=name;
      for(const entry of [...data.tasks,...data.history]){
        if(entry.attribute===previous)entry.attribute=name;
      }
    }
    return data;
  }
  function save(){
    localStorage.setItem(KEY,JSON.stringify(state));
    window.dispatchEvent(new Event("player-progress-change"));
  }
  function xpSpent(){return state.redemptions.reduce((sum,r)=>sum+Number(r.xpCost||0),0);}
  function xpAvailable(){return Math.max(0,xpTotal()-xpSpent());}
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const missionRisks = {
    low: {name:"Baixo", coins:{bronze:2}},
    medium: {name:"Médio", coins:{bronze:3,silver:1}},
    high: {name:"Alto", coins:{bronze:4,silver:1,gold:1}},
  };
  const riskKey = value => Object.hasOwn(missionRisks,value) ? value : "low";
  function coinLabel(coins) {
    return [["bronze","bronze"],["silver","prata"],["gold","ouro"]]
      .filter(([key]) => coins?.[key] > 0)
      .map(([key,label]) => `${coins[key]} ${label}`).join(" · ");
  }
  function xpTotal(){return state.history.reduce((s,h)=>s+Number(h.xp||0),0);}
  function levelFrom(xp){let level=1,remaining=xp,needed=100;while(remaining>=needed&&level<100000){remaining-=needed;level++;needed=100+(level-1)*25;}return {level,into:remaining,needed};}
  window.levelUpLevelFromXp = levelFrom;
  function currentRank(level){return [...state.ranks].sort((a,b)=>a.level-b.level).filter(r=>level>=r.level).at(-1)||{name:"Sem patente",icon:"◇"};}
  function dayDone(){return state.completions[today()]||[];}
  function activeTasks(){return state.tasks.filter(t=>t.frequency==="daily"||!t.completedOnce);}
  function completedToday(){return activeTasks().filter(t=>dayDone().includes(t.id));}
  function streak(){let n=0,d=new Date();for(let i=0;i<365;i++){const k=new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).format(d);if((state.completions[k]||[]).length){n++;d.setDate(d.getDate()-1);}else if(i===0)d.setDate(d.getDate()-1);else break;}return n;}
  function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2300);}
  function fillAttributeSelect(selected){$("taskAttribute").innerHTML=state.attributes.map(a=>`<option value="${esc(a.name)}">${esc(a.name)}</option>`).join("");if(selected)$("taskAttribute").value=selected;}
  function render(){
    const xp=xpTotal(),lv=levelFrom(xp),rank=currentRank(lv.level),done=completedToday(),active=activeTasks();
    $("playerName").textContent=state.player||"Jogador";$("level").textContent=lv.level;$("rankName").textContent=`Patente: ${rank.icon||""} ${rank.name}`;
    $("xpLabel").textContent=`${lv.into} / ${lv.needed} XP`;$("xpBar").style.width=(lv.into/lv.needed*100)+"%";$("nextLevel").textContent=`${lv.needed-lv.into} XP para o próximo nível`;
    $("totalXp").textContent=xp;$("todayCount").textContent=`${done.length}/${active.length}`;$("streak").textContent=streak()+" dias";
    $("todayDate").textContent=new Date().toLocaleDateString("pt-BR",{timeZone:TZ,weekday:"short",day:"2-digit",month:"short"});
    $("taskList").innerHTML=active.map(t=>{const yes=dayDone().includes(t.id),key=riskKey(t.risk),risk=missionRisks[key];return `<article class="task-card ${yes?"done":""}"><input class="task-check" type="checkbox" data-complete="${esc(t.id)}" ${yes?"checked":""} aria-label="Concluir ${esc(t.name)}"><div class="task-main"><div class="task-name">${esc(t.name)}</div><div class="task-detail">${esc(t.detail||"Missão pessoal")}</div><div class="task-meta"><span class="tag">${esc(t.attribute)}</span><span class="tag">${t.frequency==="once"?"Única":"Diária"}</span><span class="tag mission-risk" data-risk="${key}">Risco ${risk.name.toLowerCase()}</span></div><div class="task-detail">${coinLabel(risk.coins)}</div></div><span class="xp-pill">${yes?"✓ CONCLUÍDA":"+"+t.xp+" XP"}</span><div class="task-actions"><button class="tiny-btn" data-edit="${esc(t.id)}">✎</button><button class="tiny-btn" data-delete="${esc(t.id)}">×</button></div></article>`}).join("")||'<p class="muted">Nenhuma missão cadastrada. Crie sua primeira missão.</p>';
    renderAttributes();renderRanks();renderAchievements();renderHistory();renderRewards();
  }
  function renderAttributes(){
    $("attributeList").innerHTML = state.attributes.map(attribute => {
      const xp = state.history.filter(entry => entry.attribute === attribute.name)
        .reduce((total, entry) => total + Number(entry.xp || 0), 0);
      const grade = Math.floor(xp / 100) + 1;
      const progress = xp % 100;
      return `<article class="attribute-card">
        <div class="attribute-top"><span>${esc(attribute.icon)} ${esc(attribute.name)}</span><strong>GRAU ${grade}</strong></div>
        <div class="attribute-desc">${esc(attribute.description)}</div>
        <div class="attribute-track" role="progressbar" aria-label="Evolução de ${esc(attribute.name)}"
          aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"
          aria-valuetext="${progress} de 100 XP neste grau">
          <span style="height:${progress}%"></span>
        </div>
        <div class="attribute-desc">${xp} XP acumulados · ${100 - progress} XP para o próximo grau</div>
        <div class="card-actions">
          <button class="tiny-btn" data-attribute-edit="${esc(attribute.id)}">Editar</button>
          <button class="tiny-btn" data-attribute-delete="${esc(attribute.id)}">Excluir</button>
        </div>
      </article>`;
    }).join("") || '<p class="muted">Nenhum atributo cadastrado.</p>';
  }
  function renderRanks(){
    const lv=levelFrom(xpTotal()).level;
    $("rankList").innerHTML=[...state.ranks].sort((a,b)=>a.level-b.level).map(r=>`<article class="rank-card"><div class="rank-top"><span>${esc(r.icon)} ${esc(r.name)} ${lv>=r.level?"✓":""}</span><span class="rank-level">NÍVEL ${r.level}+</span></div><div class="rank-desc">${esc(r.description||"")}</div><div class="card-actions"><button class="tiny-btn" data-rank-edit="${esc(r.id)}">Editar</button><button class="tiny-btn" data-rank-delete="${esc(r.id)}">Excluir</button></div></article>`).join("")||'<p class="muted">Nenhuma patente cadastrada.</p>';
  }
  function renderAchievements(){
    const xp=xpTotal(),count=state.history.length,defs=[["🌱","Primeiro passo","Conclua sua primeira missão",count>=1],["⚔️","Caçador ativo","Conclua 10 missões",count>=10],["🔥","Em chamas","Mantenha uma sequência de 3 dias",streak()>=3],["💠","Nível 5","Alcance o nível 5",levelFrom(xp).level>=5],["📚","Mente em expansão","Acumule 300 XP em Intelecto",state.history.filter(h=>h.attribute==="Intelecto").reduce((s,h)=>s+h.xp,0)>=300],["👑","Despertar","Acumule 1.000 XP",xp>=1000]];
    $("achievementList").innerHTML=defs.map(a=>`<div class="achievement ${a[3]?"":"locked"}"><div class="medal">${a[0]}</div><strong>${a[1]}</strong><p>${a[2]}${a[3]?" · Desbloqueada":" · Bloqueada"}</p></div>`).join("");
  }
  function renderHistory(){
    const entries=[...state.history].sort((a,b)=>b.timestamp-a.timestamp).slice(0,100);
    $("historyList").innerHTML=entries.length?entries.map(h=>`<div class="history-item"><div><strong>${esc(h.name)}</strong><br><span>${new Date(h.timestamp).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}${h.justification?" · Justificativa: "+esc(h.justification):""}${h.photo?" · Foto anexada":""}${h.coins?" · "+esc(coinLabel(h.coins)):""}</span></div><strong>+${h.xp} XP</strong></div>`).join(""):'<p class="muted">Suas missões concluídas aparecerão aqui.</p>';
  }
  function decodePhoto(src) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=()=>reject(Error("Não foi possível abrir a foto. Selecione uma imagem compatível."));
      image.src=src;
    });
  }
  function photoSignature(image) {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,64,64);
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(image,0,0,64,64);
    const pixels=ctx.getImageData(0,0,64,64).data;
    const rgb=[];
    // Average each tile to keep browser resampling noise from dominating the comparison.
    for(let y=0;y<64;y+=4){
      for(let x=0;x<64;x+=4){
        const channels=[0,0,0];
        for(let row=y;row<y+4;row++){
          for(let col=x;col<x+4;col++){
            const i=(row*64+col)*4;
            for(let channel=0;channel<3;channel++)channels[channel]+=pixels[i+channel];
          }
        }
        rgb.push(...channels.map(sum=>Math.round(sum/16)));
      }
    }
    return btoa(String.fromCharCode(...rgb));
  }
  function similarProof(first,second) {
    if(typeof second!=="string"||second.length!==1024)return false;
    if(first===second)return true;
    const a=atob(first);
    let b;
    try{b=atob(second);}catch{return false;}
    if(a.length!==b.length)return false;
    let delta=0;
    for(let i=0;i<a.length;i++)delta+=a.charCodeAt(i)-b.charCodeAt(i);
    const brightness=Math.max(-14,Math.min(14,delta/a.length));
    let difference=0, strongDifferences=0;
    for(let i=0;i<a.length;i+=3){
      let pixel=0;
      for(let channel=0;channel<3;channel++){
        pixel+=Math.abs(a.charCodeAt(i+channel)-b.charCodeAt(i+channel)-brightness);
      }
      difference+=pixel;
      if(pixel>72)strongDifferences++;
    }
    return difference/a.length<=6 && strongDifferences<=12;
  }
  async function prepareProof(file){
    if(!file||!file.size||!/^image\//.test(file.type)||file.type==="image/svg+xml"){
      throw Error("Selecione uma foto válida.");
    }
    const url=URL.createObjectURL(file);
    try{
      const image=await decodePhoto(url);
      const scale=Math.min(1,900/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#fff";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const photo=canvas.toDataURL("image/jpeg",.66);
      if(!photo.startsWith("data:image/jpeg;base64,")){
        throw Error("Não foi possível preparar a foto.");
      }
      const digest=globalThis.crypto?.subtle
        ? await crypto.subtle.digest("SHA-256",await file.arrayBuffer())
        : null;
      const hash=digest ? btoa(String.fromCharCode(...new Uint8Array(digest))) : "";
      return {photo,proof:{hash,grid:photoSignature(canvas),version:2}};
    }finally{
      URL.revokeObjectURL(url);
    }
  }
  async function verifyProof(candidate,history) {
    const checked=[];
    for(const entry of history){
      let grid=entry.proof?.version===2 ? entry.proof.grid : null;
      if(!grid&&typeof entry.photo==="string"&&/^data:image\/(?:jpeg|png|webp|gif);base64,/i.test(entry.photo)){
        const image=await decodePhoto(entry.photo).catch(()=>null);
        if(image)grid=photoSignature(image);
      }
      if(entry.photo===candidate.photo ||
        (candidate.proof.hash&&entry.proof?.hash===candidate.proof.hash) ||
        similarProof(candidate.proof.grid,grid)){
        throw Error("Esta foto já foi usada ou é muito parecida com um comprovante anterior. Envie uma nova foto.");
      }
      checked.push(grid&&entry.proof?.version!==2
        ? {...entry,proof:{...entry.proof,grid,version:2}}
        : entry);
    }
    return checked;
  }
  function complete(id, checked, photo = "", proof, verifiedHistory) {
    state = load();
    const task = state.tasks.find(item => item.id === id);
    if (!task) return render();
    const date = today();
    const done = state.completions[date] || [];
    const exists = done.includes(id);
    if (checked === exists || (checked && (!photo || (task.frequency === "once" && task.completedOnce)))) return render();
    const previous = state;
    const risk = riskKey(task.risk);
    const coins = missionRisks[risk].coins;
    state = {
      ...state,
      completions: {...state.completions,[date]:checked ? [...done,id] : done.filter(entry => entry !== id)},
      history: checked ? [...verifiedHistory,{
        taskId:id, name:task.name, xp:Number(task.xp), attribute:task.attribute,
        date, timestamp:Date.now(), photo, proof, risk, coins,
      }] : state.history.filter(entry => entry.taskId !== id || entry.date !== date),
      tasks: task.frequency === "once"
        ? state.tasks.map(item => item === task ? {...item,completedOnce:checked} : item)
        : state.tasks,
    };
    try { save(); } catch (error) {
      state = previous;
      if (error.name === "QuotaExceededError") throw Error("O armazenamento local está cheio. A conclusão não pôde ser atualizada.");
      throw error;
    }
    toast(checked ? `Missão concluída! +${task.xp} XP · +${coinLabel(coins)}` : "Conclusão desfeita.");
    render();
  }
  function openTask(t=null){editingTask=t?.id||null;$("taskForm").reset();$("taskDialogTitle").textContent=t?"Editar missão":"Criar missão";$("taskName").value=t?.name||"";$("taskDetail").value=t?.detail||"";$("taskXp").value=t?.xp||20;$("taskFrequency").value=t?.frequency||"daily";$("taskRisk").value=riskKey(t?.risk);fillAttributeSelect(t?.attribute||state.attributes[0]?.name);$("taskDialog").showModal();}
  $("taskList").addEventListener("change",e=>{if(e.target.matches("[data-complete]")){const id=e.target.dataset.complete;if(e.target.checked){pendingCompletionId=id;$("completionForm").reset();$("completionStatus").textContent="";$("completionDialog").showModal();}else complete(id,false);}});
  $("completionPhoto").addEventListener("change",()=>{$("completionStatus").textContent="";});
  $("completionForm").onsubmit=async e=>{
    e.preventDefault();
    const id=pendingCompletionId;
    const dialog=$("completionDialog");
    const status=$("completionStatus");
    const submit=e.currentTarget.querySelector('[type="submit"]');
    if(!id||submit.disabled)return;
    const input=$("completionPhoto");
    const file=input.files[0];
    const current=()=>dialog.open&&pendingCompletionId===id&&input.files[0]===file;
    submit.disabled=true;
    status.textContent="Verificando comprovante…";
    try{
      const candidate=await prepareProof(file);
      const confirmProof=async()=>{
        if(!current())return;
        const snapshot=localStorage.getItem(KEY);
        const history=await verifyProof(candidate,load().history);
        if(!current())return;
        if(localStorage.getItem(KEY)!==snapshot)throw Error("O progresso mudou em outra aba. Toque em confirmar para verificar de novo.");
        complete(id,true,candidate.photo,candidate.proof,history);
        pendingCompletionId=null;
        dialog.close();
      };
      if(navigator.locks)await navigator.locks.request(KEY,confirmProof);
      else await confirmProof();
    }catch(err){
      if(current())status.textContent=err.message||"Não foi possível verificar a foto.";
    }finally{
      submit.disabled=false;
    }
  };
  $("completionDialog").addEventListener("close",()=>{if(pendingCompletionId){pendingCompletionId=null;render();}});
  $("taskList").addEventListener("click",e=>{const ed=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");if(ed)openTask(state.tasks.find(t=>t.id===ed.dataset.edit));if(del&&confirm("Excluir esta missão? O histórico já registrado será preservado.")){state.tasks=state.tasks.filter(t=>t.id!==del.dataset.delete);save();render();}});
  $("addTaskBtn").onclick=()=>openTask();
  $("taskForm").onsubmit=async e=>{e.preventDefault();const data={name:$("taskName").value.trim(),detail:$("taskDetail").value.trim(),attribute:$("taskAttribute").value,xp:Number($("taskXp").value),frequency:$("taskFrequency").value,risk:riskKey($("taskRisk").value)};if(!data.name||!Number.isFinite(data.xp)||data.xp<1)return;
    if(editingTask){const t=state.tasks.find(x=>x.id===editingTask);if(t)Object.assign(t,data);}else state.tasks.push({id:"task-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),...data,active:true,completedOnce:false});
    save();$("taskDialog").close();render();toast("Missão salva.");};
  function renderRewards(){
    const available=xpAvailable(),earned=xpTotal(),completed=state.history.length;
    $("availableXp").textContent=available+" XP";$("earnedXp").textContent=earned+" XP";
    $("rewardList").innerHTML=state.rewards.length?state.rewards.map(r=>{
      const latest=state.redemptions.filter(x=>x.rewardId===r.id&&x.expiresAt>Date.now()).sort((a,b)=>b.expiresAt-a.expiresAt)[0];
      const can=!latest&&available>=Number(r.cost)&&completed>=Number(r.requirement||0),remaining=Math.max(0,Number(r.cost)-available),missing=Math.max(0,Number(r.requirement||0)-completed);
      return `<article class="reward-card"><div class="reward-card-top"><div><strong>${esc(r.name)}</strong><p>${esc(r.description||"Recompensa pessoal")}</p></div><span class="reward-cost">${Number(r.cost)} XP</span></div><div class="reward-meta"><span>${Number(r.duration)} min</span><span>${Number(r.requirement||0)} missões exigidas</span></div>${latest?`<p class="reward-active">Resgatada · expira em ${new Date(latest.expiresAt).toLocaleString("pt-BR")}</p>`:""}<p class="reward-requirement">${can?"Requisitos atendidos":(remaining>0?remaining+" XP faltando · ":"")+(missing>0?missing+" missão(ões) faltando":"")}</p><div class="reward-actions"><button class="primary-btn" data-reward-claim="${esc(r.id)}" ${can?"":"disabled"}>${latest?"Em uso":"Resgatar"}</button><button class="tiny-btn" data-reward-edit="${esc(r.id)}">Editar</button><button class="tiny-btn" data-reward-delete="${esc(r.id)}">Excluir</button></div></article>`;
    }).join(""):'<p class="muted">Nenhuma recompensa cadastrada. Adicione YouTube, Instagram, jogos ou outra atividade que deseja liberar após cumprir suas metas.</p>';
    const entries=[...state.redemptions].sort((a,b)=>b.claimedAt-a.claimedAt).slice(0,30);
    $("redemptionList").innerHTML=entries.length?entries.map(r=>`<div class="history-item"><div><strong>${esc(r.name)}</strong><br><span>${new Date(r.claimedAt).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})} · ${r.expiresAt>Date.now()?"Ativa até "+new Date(r.expiresAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"Expirada"}</span></div><strong>-${r.xpCost} XP</strong></div>`).join(""):'<p class="muted">Seus resgates aparecerão aqui.</p>';
  }
  let editingReward=null;
  function openReward(r=null){editingReward=r?.id||null;$("rewardForm").reset();$("rewardDialogTitle").textContent=r?"Editar recompensa":"Nova recompensa";$("rewardName").value=r?.name||"";$("rewardDescription").value=r?.description||"";$("rewardCost").value=r?.cost||50;$("rewardDuration").value=r?.duration||30;$("rewardRequirement").value=r?.requirement||0;$("rewardDialog").showModal();}
  $("addRewardBtn").onclick=()=>openReward();
  $("rewardForm").onsubmit=e=>{e.preventDefault();const d={name:$("rewardName").value.trim(),description:$("rewardDescription").value.trim(),cost:Number($("rewardCost").value),duration:Number($("rewardDuration").value),requirement:Number($("rewardRequirement").value)};if(!d.name||!Number.isInteger(d.cost)||d.cost<1||!Number.isInteger(d.duration)||d.duration<1||!Number.isInteger(d.requirement)||d.requirement<0)return;if(editingReward){const r=state.rewards.find(x=>x.id===editingReward);if(r)Object.assign(r,d);}else state.rewards.push({id:"reward-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),...d});save();$("rewardDialog").close();render();toast("Recompensa salva.");};
  $("rewardList").addEventListener("click",e=>{const claim=e.target.closest("[data-reward-claim]"),edit=e.target.closest("[data-reward-edit]"),del=e.target.closest("[data-reward-delete]");if(edit){openReward(state.rewards.find(r=>r.id===edit.dataset.rewardEdit));return;}if(del){const r=state.rewards.find(x=>x.id===del.dataset.rewardDelete);if(r&&confirm("Excluir esta recompensa? O histórico de resgates será preservado.")){state.rewards=state.rewards.filter(x=>x.id!==r.id);save();render();}return;}if(claim){const r=state.rewards.find(x=>x.id===claim.dataset.rewardClaim);if(!r)return;if(state.redemptions.some(x=>x.rewardId===r.id&&x.expiresAt>Date.now())){toast("Esta recompensa já está ativa.");return;}if(xpAvailable()<Number(r.cost)||state.history.length<Number(r.requirement||0)){toast("Você ainda não cumpriu os requisitos.");return;}if(!confirm("Resgatar "+r.name+" por "+r.cost+" XP durante "+r.duration+" minutos?"))return;const now=Date.now();state.redemptions.push({id:"redeem-"+now,rewardId:r.id,name:r.name,xpCost:Number(r.cost),claimedAt:now,expiresAt:now+Number(r.duration)*60000});save();render();toast("Recompensa resgatada! Aproveite o período.");}});
  function openAttribute(a=null){editingAttribute=a?.id||null;$("attributeForm").reset();$("attributeDialogTitle").textContent=a?"Editar atributo":"Novo atributo";$("attributeName").value=a?.name||"";$("attributeDescription").value=a?.description||"";$("attributeIcon").value=a?.icon||"✦";$("attributeDialog").showModal();}
  $("addAttributeBtn").onclick=()=>openAttribute();
  $("attributeForm").onsubmit=e=>{e.preventDefault();const d={name:$("attributeName").value.trim(),description:$("attributeDescription").value.trim(),icon:$("attributeIcon").value.trim()||"✦"};if(!d.name)return;if(editingAttribute){const old=state.attributes.find(a=>a.id===editingAttribute);if(old){const previous=old.name;Object.assign(old,d);state.tasks.forEach(t=>{if(t.attribute===previous)t.attribute=d.name;});state.history.forEach(h=>{if(h.attribute===previous)h.attribute=d.name;});}}else state.attributes.push({id:"attr-"+Date.now(),...d});save();$("attributeDialog").close();render();toast("Atributo salvo.");};
  $("attributeList").addEventListener("click",e=>{const ed=e.target.closest("[data-attribute-edit]"),del=e.target.closest("[data-attribute-delete]");if(ed)openAttribute(state.attributes.find(a=>a.id===ed.dataset.attributeEdit));if(del){const a=state.attributes.find(x=>x.id===del.dataset.attributeDelete);if(a&&confirm(`Excluir ${a.name}? Missões associadas precisarão ser reconfiguradas.`)){state.attributes=state.attributes.filter(x=>x.id!==a.id);save();render();}}});
  function openRank(r=null){editingRank=r?.id||null;$("rankForm").reset();$("rankDialogTitle").textContent=r?"Editar patente":"Nova patente";$("rankNameInput").value=r?.name||"";$("rankLevelInput").value=r?.level||1;$("rankDescriptionInput").value=r?.description||"";$("rankIconInput").value=r?.icon||"♛";$("rankDialog").showModal();}
  $("addRankBtn").onclick=()=>openRank();
  $("rankForm").onsubmit=e=>{e.preventDefault();const d={name:$("rankNameInput").value.trim(),level:Number($("rankLevelInput").value),description:$("rankDescriptionInput").value.trim(),icon:$("rankIconInput").value.trim()||"♛"};if(!d.name||d.level<1)return;if(editingRank){const r=state.ranks.find(x=>x.id===editingRank);if(r)Object.assign(r,d);}else state.ranks.push({id:"rank-"+Date.now(),...d});save();$("rankDialog").close();render();toast("Patente salva.");};
  $("rankList").addEventListener("click",e=>{const ed=e.target.closest("[data-rank-edit]"),del=e.target.closest("[data-rank-delete]");if(ed)openRank(state.ranks.find(r=>r.id===ed.dataset.rankEdit));if(del){const r=state.ranks.find(x=>x.id===del.dataset.rankDelete);if(r&&confirm(`Excluir a patente ${r.name}?`)){state.ranks=state.ranks.filter(x=>x.id!==r.id);save();render();}}});
  $("settingsBtn").onclick=()=>{$("nameInput").value=state.player;$("settingsDialog").showModal();};
  $("settingsForm").onsubmit=e=>{e.preventDefault();state.player=$("nameInput").value.trim()||"Jogador";save();render();$("settingsDialog").close();toast("Perfil atualizado.");};
  document.querySelectorAll(".close-dialog").forEach(b=>b.onclick=()=>b.closest("dialog").close());
  $("resetBtn").onclick=()=>{if(confirm("Apagar todo o progresso deste dispositivo?")){state=fresh();save();render();$("settingsDialog").close();toast("Progresso reiniciado.");}};
  document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id===b.dataset.tab));});
  $("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="level-up-backup-"+today()+".json";a.click();URL.revokeObjectURL(url);toast("Backup exportado.");};
  $("importInput").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const x=JSON.parse(await f.text());if(!x||!Array.isArray(x.tasks)||!Array.isArray(x.history)||!Array.isArray(x.attributes)||!Array.isArray(x.ranks))throw Error();if(confirm("Importar este backup substituirá o progresso atual?")){state=normalizeProgress({...fresh(),...x});save();render();toast("Backup importado.");}}catch(err){alert("Arquivo de backup inválido ou incompatível.");}e.target.value="";};
  window.addEventListener("storage", event => {
    if (event.key === KEY) {
      state = load();
      render();
    }
  });
  if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(()=>{});
  save();render();
})();
