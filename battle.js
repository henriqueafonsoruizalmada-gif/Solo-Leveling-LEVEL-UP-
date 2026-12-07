(() => {
"use strict";
const MAIN="levelup-local-v2", KEY="levelup-arena-v1", $=id=>document.getElementById(id);
const cards=[
{id:"sword",name:"Espada do Aprendiz",type:"weapon",stat:8,unlock:0,rarity:"Comum"},
{id:"leather",name:"Armadura de Couro",type:"armor",stat:5,unlock:0,rarity:"Comum"},
{id:"frost",name:"Projétil Glacial",type:"spell",stat:25,unlock:1,rarity:"Incomum"},
{id:"cloak",name:"Manto das Sombras",type:"armor",stat:12,unlock:3,rarity:"Raro"},
{id:"eclipse",name:"Lâmina do Eclipse",type:"weapon",stat:18,unlock:5,rarity:"Épico"},
{id:"shield",name:"Escudo Espiritual",type:"armor",stat:18,unlock:10,rarity:"Épico"},
{id:"solar",name:"Explosão Solar",type:"spell",stat:42,unlock:15,rarity:"Lendário"}
];
const enemyArt={
  "Lobo das Ruínas":"wolf",
  "Sentinela Sombria":"sentinel",
  "Cavaleiro Corrompido":"knight",
  "Guardião do Abismo":"guardian"
};
const cardEffects={
  weapon:"Amplia o dano dos golpes de arma.",
  armor:"Reduz o dano dos ataques inimigos.",
  spell:"Causa dano direto a um inimigo."
};
const fresh=()=>({wins:0,coins:{bronze:0,silver:0,gold:0},gear:{weapon:"sword",armor:"leather"},unlocked:["sword","leather"],battle:null,log:["A Arena está pronta."]});
let game=load(),main=readMain(),turn=true,busy=false;
function load(){try{return Object.assign(fresh(),JSON.parse(localStorage.getItem(KEY)||"{}"));}catch(e){return fresh();}}
function readMain(){try{return JSON.parse(localStorage.getItem(MAIN)||"{}");}catch(e){return {};}}
function save(){localStorage.setItem(KEY,JSON.stringify(game));}
function missions(){return Array.isArray(main.history)?main.history.length:0;}
function card(id){return cards.find(c=>c.id===id)||cards[0];}
function sync(){
  const earned = cards.filter(c => missions() >= c.unlock && !game.unlocked.includes(c.id));
  for (const c of earned) {
    game.unlocked.push(c.id);
    if (c.type !== "spell" && c.unlock > 0) game.gear[c.type] = c.id;
    game.log.unshift("Nova carta: " + c.name + " — desbloqueada por missões reais.");
  }
  if (earned.length) save();
}
function stats(){const h=Array.isArray(main.history)?main.history:[];const xp=h.reduce((s,x)=>s+Number(x.xp||0),0);const combat=h.filter(x=>["Dano","Força"].includes(x.attribute)).reduce((s,x)=>s+Number(x.xp||0),0);const health=h.filter(x=>x.attribute==="Saúde").reduce((s,x)=>s+Number(x.xp||0),0);return {level:Math.max(1,Math.floor(Math.sqrt(xp/100))+1),attack:Math.min(24,Math.floor(combat/100)*2),hp:100+Math.min(50,Math.floor(health/100)*5)};}
function equipped(type){return card(game.gear[type]).stat;}
function enemyForNext(){const n=game.wins+1,names=["Lobo das Ruínas","Sentinela Sombria","Cavaleiro Corrompido","Guardião do Abismo"],hp=75+Math.min(100,n*9);return {name:names[Math.min(3,Math.floor((n-1)/2))],hp:hp,max:hp,attack:10+Math.min(12,n*2),defense:Math.min(8,Math.floor(n/2))};}
function start(){const s=stats(),e=enemyForNext();game.battle={hp:s.hp,max:s.hp,energy:3,enemy:e,active:true,guard:false};turn=true;busy=false;game.log.unshift("Combate iniciado: "+e.name+".");save();render();}
function finish(win){const b=game.battle;if(!b||!b.active)return;b.active=false;if(win){game.wins++;const reward=15+Math.min(15,game.wins*2);game.coins.bronze+=reward;let bonus="";if(game.wins%3===0){game.coins.silver++;bonus=" +1 prata";}if(game.wins%10===0){game.coins.gold++;bonus+=" +1 ouro";}game.log.unshift("Vitória! +"+reward+" bronze"+bonus+".");b.result="win";}else{game.log.unshift("Derrota. Recupere-se e tente novamente.");b.result="loss";}save();render();}
function enemyTurn(){const b=game.battle;if(!b||!b.active)return;turn=false;busy=true;render();setTimeout(()=>{const damage=Math.max(3,b.enemy.attack-equipped("armor")-(b.guard?12:0));b.hp=Math.max(0,b.hp-damage);b.guard=false;game.log.unshift(b.enemy.name+" causou "+damage+" de dano.");if(b.hp<=0){finish(false);return;}b.energy=Math.min(3,b.energy+1);turn=true;busy=false;save();render();},550);}
function act(id){const b=game.battle;if(!b||!b.active||!turn||busy)return;let damage=0;const bonus=stats().attack,weapon=equipped("weapon");if(id==="slash")damage=18+weapon+bonus;if(id==="heavy"){if(b.energy<2)return;b.energy-=2;damage=29+weapon+bonus;}if(id==="frost"){if(b.energy<2||!game.unlocked.includes("frost"))return;b.energy-=2;damage=card("frost").stat+Math.floor(bonus/2);}if(id==="solar"){if(b.energy<3||!game.unlocked.includes("solar"))return;b.energy-=3;damage=card("solar").stat+bonus;}if(id==="guard"){b.guard=true;b.energy=Math.min(3,b.energy+1);game.log.unshift("Você se protegeu.");enemyTurn();return;}if(id==="heal"){if(b.energy<2||b.hp===b.max)return;b.energy-=2;b.hp=Math.min(b.max,b.hp+20);game.log.unshift("Você recuperou 20 pontos de vida.");enemyTurn();return;}const dealt=Math.max(5,damage-b.enemy.defense);b.enemy.hp=Math.max(0,b.enemy.hp-dealt);game.log.unshift("Você causou "+dealt+" de dano.");if(b.enemy.hp<=0){finish(true);return;}enemyTurn();}
function artwork(id){
  return `<img class="card-art" src="assets/arena/${id}.webp" width="320" height="320" alt="" loading="lazy" decoding="async">`;
}
function renderCard(c){
  const locked=!game.unlocked.includes(c.id);
  const active=game.gear[c.type]===c.id;
  const type=c.type==="weapon"?"Arma":c.type==="armor"?"Armadura":"Magia";
  const stat=c.type==="weapon"?"ATQ +":c.type==="armor"?"DEF +":"Dano ";
  const status=locked?`${c.unlock} ${c.unlock===1?"missão":"missões"} para desbloquear`:active?"Equipada":"";
  return `<button type="button" class="arena-card rarity-${c.rarity.toLowerCase()}" data-card="${c.id}" ${locked?"disabled":""}>
    ${artwork(c.id)}
    <span class="card-meta"><span>${type}</span><span>${c.rarity}</span></span>
    <strong>${c.name}</strong>
    <span class="card-stat">${stat}${c.stat}</span>
    <small>${cardEffects[c.type]}${c.type==="spell"?` Custa ${c.id==="solar"?3:2} de energia.`:""}</small>
    ${status?`<span class="card-status">${status}</span>`:""}
  </button>`;
}
function renderActions(b,s){
  const weapon=card(game.gear.weapon);
  const actions=[
    {id:"slash",art:weapon.id,name:"Golpe rápido",rarity:"Comum",stat:`Dano ${18+weapon.stat+s.attack}`,effect:"Ataque de arma · sem custo"},
    {id:"heavy",art:weapon.id,name:"Corte pesado",rarity:"Incomum",stat:`Dano ${29+weapon.stat+s.attack}`,effect:"Ataque de arma · 2 de energia",cost:2},
    {id:"guard",art:"shield",name:"Defender",rarity:"Comum",stat:"Defesa +12",effect:"Reduz o próximo golpe e recupera 1 de energia."},
    {id:"heal",art:"heal",name:"Recuperar",rarity:"Comum",stat:"Vida +20",effect:"Cura até 20 de vida · 2 de energia",cost:2,full:b.hp===b.max},
    {id:"frost",art:"frost",name:card("frost").name,rarity:card("frost").rarity,stat:`Dano ${card("frost").stat+Math.floor(s.attack/2)}`,effect:"Magia de gelo · 2 de energia",cost:2,unlock:1},
    {id:"solar",art:"solar",name:card("solar").name,rarity:card("solar").rarity,stat:`Dano ${card("solar").stat+s.attack}`,effect:"Magia solar · 3 de energia",cost:3,unlock:15}
  ];
  $("actionCards").innerHTML=actions.map(a=>{
    const locked=a.unlock&&!game.unlocked.includes(a.id);
    const disabled=!turn||busy||b.energy<(a.cost||0)||a.full||locked;
    return `<button type="button" class="arena-card arena-action rarity-${a.rarity.toLowerCase()}" data-action="${a.id}" ${disabled?"disabled":""}>
      ${artwork(a.art)}
      <span class="card-meta"><span>Ação</span><span>${a.rarity}</span></span>
      <strong>${a.name}</strong>
      <span class="card-stat">${a.stat}</span>
      <small>${a.effect}</small>
      ${locked?`<span class="card-status">${a.unlock} ${a.unlock===1?"missão":"missões"} para desbloquear</span>`:""}
    </button>`;
  }).join("");
}
function renderAvatar(){
  const unlocked = cards.filter(c => game.unlocked.includes(c.id));
  const spells = unlocked.filter(c => c.type === "spell");
  const visible = [...spells];
  for (const [type, id] of [["weapon", "avatarWeapon"], ["armor", "avatarArmor"]]) {
    const choices = unlocked.filter(c => c.type === type);
    const selected = choices.find(c => c.id === game.gear[type]) || choices[0];
    const select = $(id);
    select.innerHTML = choices.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
    select.value = selected.id;
    visible.push(selected);
  }
  $("avatarLayers").innerHTML = visible.map(c =>
    `<img class="avatar-item avatar-item-${c.id}" src="assets/arena/${c.id}.webp" alt="">`
  ).join("");
  $("avatarSpells").textContent = spells.length
    ? `Magias: ${spells.map(c => c.name).join(" · ")}`
    : "Nenhuma magia desbloqueada";
}

function equip(c){
  game.gear[c.type] = c.id;
  game.log.unshift(c.name + " equipado.");
  save();
  render();
}

function render(){
  main=readMain();
  sync();
  renderAvatar();
  const s=stats(),b=game.battle,active=Boolean(b?.active);
  const enemy=b?.enemy||enemyForNext();
  $("arenaPlayerName").textContent=main.player||"Jogador";
  $("arenaLevel").textContent=s.level;
  $("arenaMissions").textContent=missions();
  $("arenaWins").textContent=game.wins;
  $("coinBronze").textContent=game.coins.bronze;
  $("coinSilver").textContent=game.coins.silver;
  $("coinGold").textContent=game.coins.gold;
  $("arenaAttack").textContent=s.attack+equipped("weapon");
  $("arenaDefense").textContent=equipped("armor");
  $("equippedWeapon").textContent=card(game.gear.weapon).name;
  $("equippedArmor").textContent=card(game.gear.armor).name;
  $("collectionGrid").innerHTML=cards.map(renderCard).join("");
  $("battleLog").replaceChildren(...game.log.slice(0,5).map(message=>{
    const li=document.createElement("li");
    li.textContent=message;
    return li;
  }));
  $("battleBoard").hidden=!active;
  $("startBattleBtn").hidden=active;
  $("energyText").hidden=!active;
  $("enemyName").textContent=enemy.name;
  const portrait=`assets/arena/${enemyArt[enemy.name]||"wolf"}.webp`;
  if($("enemyPortrait").getAttribute("src")!==portrait)$("enemyPortrait").src=portrait;
  const hp=b?.hp??s.hp,max=b?.max??s.hp;
  $("heroHpText").textContent=`${hp} / ${max}`;
  $("heroHpBar").style.width=Math.max(0,hp/max*100)+"%";
  $("enemyHpText").textContent=`${enemy.hp} / ${enemy.max}`;
  $("enemyHpBar").style.width=Math.max(0,enemy.hp/enemy.max*100)+"%";
  $("battleScene").dataset.phase=active?(turn?"player":"enemy"):"idle";
  if(active){
    $("energyText").textContent=`Energia ${b.energy} / 3`;
    $("battleStatus").textContent=turn?"Sua vez. Escolha uma carta.":"O inimigo está atacando…";
    renderActions(b,s);
  }else{
    const results={win:"Vitória! Recompensa recebida.",loss:"Derrota. Tente novamente."};
    $("battleStatus").textContent=results[b?.result]||(b?"Combate encerrado.":"Nenhum combate ativo.");
    $("actionCards").replaceChildren();
  }
}
$("startBattleBtn").addEventListener("click",start);
$("actionCards").addEventListener("click",event=>{
  const button=event.target.closest("[data-action]");
  if(button)act(button.dataset.action);
});
$("collectionGrid").addEventListener("click",event=>{
  const button=event.target.closest("[data-card]");
  if(!button)return;
  const c=card(button.dataset.card);
  if(!game.unlocked.includes(c.id))return;
  if(c.type==="spell"){
    $("battleStatus").textContent=`Use ${c.name} nas cartas de ação durante o combate.`;
    return;
  }
  equip(c);
  $("collectionGrid").querySelector(`[data-card="${c.id}"]`).focus();
});
document.querySelector('[data-tab="arena"]').addEventListener("click",render);
for (const [type, id] of [["weapon", "avatarWeapon"], ["armor", "avatarArmor"]]) {
  $(id).addEventListener("change", event => {
    const selected = cards.find(c => c.id === event.target.value && c.type === type);
    if (selected && game.unlocked.includes(selected.id)) equip(selected);
  });
}
window.addEventListener("player-progress-change", render);
window.addEventListener("storage", event => {
  if (event.key === MAIN) {
    game = load();
    render();
  }
  if (event.key === KEY) {
    game = load();
    renderAvatar();
  }
});
render();
})();
