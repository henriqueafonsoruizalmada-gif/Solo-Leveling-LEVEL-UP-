(() => {
"use strict";
const MAIN="levelup-local-v2", KEY="levelup-arena-v1", $=id=>document.getElementById(id);
const cards = [
  {id:"sword", name:"Espada do Aprendiz", type:"weapon", stat:8, unlock:0, rarity:"Comum"},
  {id:"runic", name:"Espada de Ferro Rúnico", type:"weapon", stat:11, unlock:2, price:25, rarity:"Comum"},
  {id:"storm", name:"Sabre da Tempestade", type:"weapon", stat:14, unlock:4, price:45, rarity:"Incomum"},
  {id:"iceblade", name:"Espada de Cristal Glacial", type:"weapon", stat:16, unlock:5, price:65, rarity:"Incomum"},
  {id:"eclipse", name:"Lâmina do Eclipse", type:"weapon", stat:18, unlock:5, rarity:"Épico"},
  {id:"obsidianblade", name:"Lâmina de Obsidiana", type:"weapon", stat:22, unlock:8, price:95, rarity:"Raro"},
  {id:"crimson", name:"Espada do Dragão Carmesim", type:"weapon", stat:26, unlock:12, price:125, rarity:"Épico"},
  {id:"royal", name:"Lâmina do Guarda Real", type:"weapon", stat:30, unlock:16, price:160, rarity:"Épico"},
  {id:"crescent", name:"Espada da Lua Crescente", type:"weapon", stat:34, unlock:20, price:200, rarity:"Lendário"},
  {id:"abyss", name:"Montante do Abismo", type:"weapon", stat:40, unlock:25, price:250, rarity:"Lendário"},
  {id:"leather", name:"Armadura de Couro", type:"armor", stat:5, unlock:0, rarity:"Comum"},
  {id:"chainmail", name:"Cota de Malha Rúnica", type:"armor", stat:8, unlock:2, price:25, rarity:"Comum"},
  {id:"cloak", name:"Manto das Sombras", type:"armor", stat:12, unlock:3, rarity:"Raro"},
  {id:"plate", name:"Armadura de Placas do Guardião", type:"armor", stat:14, unlock:5, price:55, rarity:"Incomum"},
  {id:"dragonscale", name:"Couraça de Escamas de Dragão", type:"armor", stat:16, unlock:8, price:75, rarity:"Raro"},
  {id:"shield", name:"Escudo Espiritual", type:"armor", stat:18, unlock:10, rarity:"Épico"},
  {id:"icearmor", name:"Armadura de Cristal Glacial", type:"armor", stat:20, unlock:12, price:105, rarity:"Raro"},
  {id:"hunter", name:"Traje do Caçador Noturno", type:"armor", stat:22, unlock:16, price:140, rarity:"Épico"},
  {id:"aurora", name:"Armadura da Aurora", type:"armor", stat:24, unlock:20, price:190, rarity:"Lendário"},
  {id:"obsidianarmor", name:"Couraça de Obsidiana", type:"armor", stat:27, unlock:25, price:230, rarity:"Lendário"},
  {id:"heal", name:"Recuperar", type:"spell", effect:"heal", stat:20, energy:2, unlock:0, rarity:"Comum"},
  {id:"frost", name:"Projétil Glacial", type:"spell", effect:"damage", stat:25, energy:2, unlock:1, rarity:"Incomum"},
  {id:"lightning", name:"Raio Encadeado", type:"spell", effect:"pierce", stat:29, energy:2, unlock:3, price:35, rarity:"Incomum"},
  {id:"spectral", name:"Chama Espectral", type:"spell", effect:"burn", stat:26, energy:2, unlock:5, price:55, rarity:"Incomum"},
  {id:"iceprison", name:"Prisão de Gelo", type:"spell", effect:"freeze", stat:24, energy:3, unlock:7, price:75, rarity:"Raro"},
  {id:"shadowstep", name:"Passo das Sombras", type:"spell", effect:"dodge", stat:16, energy:3, unlock:9, price:90, rarity:"Raro"},
  {id:"barrier", name:"Barreira Arcana", type:"spell", effect:"barrier", stat:25, energy:1, unlock:11, price:110, rarity:"Épico"},
  {id:"solar", name:"Explosão Solar", type:"spell", effect:"damage", stat:42, energy:3, unlock:15, rarity:"Lendário"},
  {id:"gravity", name:"Vórtice Gravitacional", type:"spell", effect:"weaken", stat:46, energy:3, unlock:19, price:175, rarity:"Épico"},
  {id:"meteors", name:"Chuva de Meteoros", type:"spell", effect:"damage", stat:62, energy:3, unlock:25, price:240, rarity:"Lendário"}
];
const typeLabels = {weapon:"Espada", armor:"Armadura", spell:"Magia"};
const spellEffects = {
  heal:"Restaura vida.",
  damage:"Causa dano direto.",
  pierce:"Ignora a defesa do inimigo.",
  burn:"Queima o inimigo por mais 8 de dano.",
  freeze:"Reduz o próximo ataque inimigo pela metade.",
  dodge:"Esquiva do próximo ataque inimigo.",
  barrier:"Protege do próximo ataque.",
  weaken:"Reduz o próximo ataque inimigo em 10."
};
const enemyArt={
  "Lobo das Ruínas":"wolf",
  "Sentinela Sombria":"sentinel",
  "Cavaleiro Corrompido":"knight",
  "Guardião do Abismo":"guardian"
};
const fresh=()=>({wins:0,coins:{bronze:0,silver:0,gold:0},gear:{weapon:"sword",armor:"leather"},unlocked:["sword","leather"],battle:null,log:["O mapa de Nocthar está disponível."]});
let game=load(),main=readMain(),turn=true,busy=false;
function load(){try{return Object.assign(fresh(),JSON.parse(localStorage.getItem(KEY)||"{}"));}catch(e){return fresh();}}
function readMain(){try{return JSON.parse(localStorage.getItem(MAIN)||"{}");}catch(e){return {};}}
function save(){localStorage.setItem(KEY,JSON.stringify(game));}
function missions(){return Array.isArray(main.history)?main.history.length:0;}
function coinBalance() {
  const balance = {bronze:0,silver:0,gold:0};
  for (const key of Object.keys(balance)) {
    const missionCoins = (main.history || []).reduce((total, entry) => {
      const earned = entry.coins?.[key];
      return total + (Number.isSafeInteger(earned) && earned > 0 ? earned : 0);
    }, 0);
    const shopSpent = key === "bronze" ? game.shopBronzeSpent || 0 : 0;
    balance[key] = Math.max(0, (game.coins[key] || 0) + missionCoins - shopSpent);
  }
  return balance;
}
function card(id){return cards.find(c=>c.id===id)||cards[0];}
function sync(){
  const earned = cards.filter(c => !c.price && missions() >= c.unlock && !game.unlocked.includes(c.id));
  for (const c of earned) {
    game.unlocked.push(c.id);
    if (c.type !== "spell" && c.unlock > 0 && c.stat >= equipped(c.type)) game.gear[c.type] = c.id;
    game.log.unshift("Nova carta: " + c.name + " — desbloqueada por missões reais.");
  }
  if (earned.length) save();
}
function stats(){const h=Array.isArray(main.history)?main.history:[];const xp=h.reduce((s,x)=>s+Number(x.xp||0),0);const combat=h.filter(x=>["Dano","Força"].includes(x.attribute)).reduce((s,x)=>s+Number(x.xp||0),0);const health=h.filter(x=>x.attribute==="Saúde").reduce((s,x)=>s+Number(x.xp||0),0);return {level:window.levelUpLevelFromXp(xp).level,attack:Math.min(24,Math.floor(combat/100)*2),hp:100+Math.min(50,Math.floor(health/100)*5)};}
function equipped(type){return card(game.gear[type]).stat;}
const regions=[{"id":"ruins","name":"Ruínas do Crepúsculo","boss":"Troll das Ruínas","art":"wolf","hp":100,"attack":14,"defense":0,"spell":"Regeneração","power":4,"color":"#47556d","weakness":"fogo","weakIds":["spectral","solar"],"effect":"regen"},{"id":"forest","name":"Floresta dos Sussurros","boss":"Bruxa da Floresta","art":"guardian","hp":115,"attack":18,"defense":3,"spell":"Maldição venenosa","power":5,"color":"#163e32","weakness":"dano físico","weakIds":["slash","heavy"],"effect":"poison"},{"id":"village","name":"Vilarejo dos Condenados","boss":"Fantasma dos Condenados","art":"sentinel","hp":130,"attack":21,"defense":5,"spell":"Intangibilidade","power":6,"color":"#614132","weakness":"magia espiritual","weakIds":["spectral","solar"],"effect":"phase"},{"id":"valley","name":"Vale das Almas","boss":"Medusa do Vale","art":"sentinel","hp":155,"attack":24,"defense":7,"spell":"Petrificação","power":7,"color":"#3c426d","weakness":"gelo","weakIds":["frost","iceprison"],"effect":"stone"},{"id":"cave","name":"Cavernas de Obsidiana","boss":"Minotauro de Obsidiana","art":"guardian","hp":180,"attack":28,"defense":9,"spell":"Investida devastadora","power":8,"color":"#47265d","weakness":"magia","weakIds":["frost","lightning","spectral","iceprison","solar","gravity","meteors"],"effect":"charge"},{"id":"mountain","name":"Montanhas da Geada","boss":"Dragão Ancestral","art":"guardian","hp":220,"attack":34,"defense":11,"spell":"Sopro glacial","power":9,"color":"#52758b","weakness":"fogo","weakIds":["spectral","solar"],"effect":"ice"},{"id":"kingdom","name":"Reino de Nocthar","boss":"Rei Vampiro","art":"knight","hp":260,"attack":38,"defense":13,"spell":"Roubo de vida","power":10,"color":"#63333a","weakness":"magia solar","weakIds":["solar"],"effect":"drain"},{"id":"abyss","name":"Trono do Abismo","boss":"Rei Demônio","art":"guardian","hp":320,"attack":45,"defense":15,"spell":"Chamas infernais","power":12,"color":"#35162e","weakness":"magia espiritual","weakIds":["spectral","solar"],"effect":"inferno"}];
const ranks=["E","D","C","B","A","S","Soberano","Monarca"];
const reactionTimes=[1500,1200,1000,900,800,700,650,600];
function difficulty(e){const i=Math.max(0,Math.min(7,(Number(e.level)||1)-1));return {rank:ranks[i],ms:reactionTimes[i]};}
let lastReaction=null;
function defendReaction(b){
  return new Promise(resolve=>{
    const layer=document.createElement("div");
    layer.style.cssText="position:fixed;inset:0;z-index:2147483647;touch-action:none;background:#0002";
    const btn=document.createElement("button");
    btn.type="button";btn.setAttribute("aria-label","Defender");
    btn.textContent="⛨";
    btn.style.cssText="position:absolute;width:48px;height:48px;min-width:48px;min-height:48px;padding:0;border:2px solid #e0d5ff;border-radius:50%;background:#5935a9;color:white;font-size:28px;box-shadow:0 0 15px #bba0ff;touch-action:none;transform:translate(-50%,-50%)";
    const w=window.innerWidth,h=window.innerHeight;
    let x,y;
    for(let i=0;i<20;i++){x=Math.max(28,Math.min(w-28,w*(.42+Math.random()*.46)));y=Math.max(28,Math.min(h-70,h*(.53+Math.random()*.29)));if(!lastReaction||Math.hypot(x-lastReaction.x,y-lastReaction.y)>=65)break;}
    lastReaction={x,y};btn.style.left=x+"px";btn.style.top=y+"px";
    layer.append(btn);document.body.append(layer);
    const ms=difficulty(b.enemy).ms;
    let done=false,timer;const start=performance.now();
    function end(value){if(done)return;done=true;clearTimeout(timer);layer.remove();document.removeEventListener("visibilitychange",hidden);resolve(value);}
    function hidden(){if(document.hidden)end(0);}
    document.addEventListener("visibilitychange",hidden);
    layer.addEventListener("pointerdown",event=>{event.preventDefault();const ratio=(performance.now()-start)/ms;end(event.target===btn&&ratio<1?(ratio<=.35?1:ratio<=.6?.8:ratio<=.8?.6:.3):0);});
    timer=setTimeout(()=>end(0),ms);
  });
}
function enemyForNext(regionId){
if(regionId){const r=regions.find(x=>x.id===regionId);if(r)return {name:r.boss,hp:r.hp,max:r.hp,attack:r.attack,defense:r.defense,level:regions.indexOf(r)+1,region:r.id,art:r.art,spell:r.spell,power:r.power,weakIds:r.weakIds,effect:r.effect};}
  const round = game.wins + 1;
  const names = ["Lobo das Ruínas", "Sentinela Sombria", "Cavaleiro Corrompido", "Guardião do Abismo"];
  const hp = 75 + Math.min(100, round * 9);
  const attack = 10 + Math.min(12, round * 2) + Math.min(24, Math.max(0, round - 8) * 2);
  const defense = Math.min(15, Math.floor(round / 2));
  return {name:names[Math.min(3, Math.floor((round - 1) / 2))], hp, max:hp, attack, defense, level:round};
}
function start(e){paused=false; remaining=30;const s=stats();game.battle={hp:s.hp,max:s.hp,energy:3,enemy:e,active:true,guard:false,round:0,enemyGuard:0,enemyIntent:"Ataque normal"};turn=true;busy=false;game.log.unshift("Combate iniciado: "+e.name+".");save();render();}
function finish(win){const b=game.battle;if(!b||!b.active)return;b.active=false;delete b.nextSide;delete b.nextTurnAt;b.pendingEnemyTurn=false;if(win){if(b.enemy.region)game.clearedRegions=[...new Set([...(game.clearedRegions||[]),b.enemy.region])];game.wins++;const reward=15+Math.min(15,game.wins*2);game.coins.bronze+=reward;let bonus="";if(game.wins%3===0){game.coins.silver++;bonus=" +1 prata";}if(game.wins%10===0){game.coins.gold++;bonus+=" +1 ouro";}game.log.unshift("Vitória! +"+reward+" bronze"+bonus+".");b.result="win";}else{game.log.unshift("Derrota. Recupere-se e tente novamente.");b.result="loss";}save();render();}
const TURN_DELAY = 3000;
function finishEnemyTurn(b) {
  b.pendingEnemyTurn = false;
  remaining = 30;
  b.energy = Math.min(3, b.energy + 1);
  turn = true;
  busy = false;
  save();
  render();
}
function resumeHandoff(b) {
  turn = b.nextSide === "player";
  busy = true;
  const timestamp = b.nextTurnAt;
  const nextSide = b.nextSide;
  const scene=$("battleScene");
  const nextPhase=turn?"player":"enemy";
  const changed=scene.dataset.phase && scene.dataset.phase!=="idle" && scene.dataset.phase!==nextPhase;
  if(changed && room.classList.contains("pov-room") && !matchMedia("(prefers-reduced-motion: reduce)").matches){
    const fade=document.createElement("div");
    fade.style.cssText="position:fixed;inset:0;background:white;z-index:2147483300;pointer-events:none;opacity:0";
    document.body.append(fade);
    const animation=fade.animate([{opacity:0},{opacity:1,offset:.5},{opacity:0}],{duration:750,easing:"linear",fill:"forwards"});
    setTimeout(()=>{if(game.battle===b&&b.active)render();},375);
    animation.onfinish=()=>fade.remove();
    setTimeout(()=>fade.remove(),800);
  }else render();
  setTimeout(() => {
    if (game.battle !== b || !b.active || b.nextTurnAt !== timestamp) return;
    const stored = load();
    if (stored.battle?.nextTurnAt !== timestamp) {
      game = stored;
      turn = !game.battle?.pendingEnemyTurn && !game.battle?.nextTurnAt;
      busy = false;
      render();
      return;
    }
    delete b.nextTurnAt;
    delete b.nextSide;
    if (nextSide === "enemy") enemyTurn();
    else finishEnemyTurn(b);
  }, Math.max(0, timestamp - Date.now()));
}
function delayNextTurn(b, nextSide) {
  if (game.battle !== b || !b.active) return;
  b.nextSide = nextSide;
  b.nextTurnAt = Date.now() + TURN_DELAY;
  b.pendingEnemyTurn = nextSide === "enemy";
  save();
  resumeHandoff(b);
}
function enemyTurn(){
  const b = game.battle;
  if (!b?.active) return;
  turn = false;
  busy = true;
  b.pendingEnemyTurn = true;
  save();
  render();
  setTimeout(async () => {
    if (game.battle !== b || !b.active) return;
    const stored = load();
    if (!stored.battle?.pendingEnemyTurn) {
      game = stored;
      turn = true;
      busy = false;
      render();
      return;
    }
    game = {...stored, battle:b};
    b.round = (b.round || 0) + 1;
    const e = b.enemy;
    // Give each guardian's signature its own turn, even against high-damage builds.
    const casting = Boolean(e.spell && b.round % 3 === 0);
    let mode = "attack";
    if (!casting && !b.frozen && !b.dodge && b.round % 4 === 2 && e.hp > 10) mode = "guard";
    else if (!casting && !b.frozen && (b.lastDamage || 0) >= 25 && b.round > 1 &&
        b.round % 3 === (e.spell ? 1 : 0)) mode = "counter";

    let technique = casting ? e.effect : mode;
    if (technique === "inferno") {
      b.abyssCasts = (b.abyssCasts || 0) + 1;
      if (b.abyssCasts % 2 === 0) technique = "summon";
    }
    const profile = enemyAnimation(e, technique);
    const label = profile.label;
    b.enemyIntent = label;
    game.log.unshift(`${e.name} usou ${label}.`);
    if (mode === "guard") b.enemyGuard = 12;

    const effects = [];
    switch (technique) {
      case "regen":
      case "drain": {
        const healed = Math.min(e.max - e.hp, technique === "regen" ? 12 : 10);
        e.hp += healed;
        if (healed) effects.push(`Inimigo: +${healed} PV`);
        break;
      }
      case "poison":
        b.poison = 2;
        effects.push("Envenenado");
        break;
      case "phase":
        b.enemyPhase = true;
        effects.push("Inimigo intangível");
        break;
      case "stone":
        b.stone = true;
        effects.push("Petrificado");
        break;
      case "ice":
        if (b.energy > 0) {
          b.energy--;
          effects.push("−1 energia");
        }
        break;
    }
    let attack = mode === "guard" ? 0 : e.attack + (mode === "counter" ? 6 : 0) +
      (casting ? e.power : 0) - (b.weaken || 0);
    if (b.frozen) attack = Math.floor(attack / 2);
    const reaction = mode !== "guard" && !b.dodge && attack > 0 ? await defendReaction(b) : 0;
    if(game.battle !== b || !b.active)return;
    const blocked=Math.round(equipped("armor")*reaction);
    const mitigated=attack-blocked-(b.guard?12:0)-(b.barrier||0);
    const damage=mode==="guard"||b.dodge?0:Math.max(0,mitigated);
    if(mode!=="guard"&&!b.dodge&&attack>0)game.log.unshift(reaction ? "Defesa por reflexo: "+blocked+" bloqueados." : "Defesa por reflexo falhou.");
    const poisonDamage = b.poison > 0 ? 4 : 0;
    b.hp = Math.max(0, b.hp - damage - poisonDamage);
    if (poisonDamage) {
      b.poison--;
      game.log.unshift("Veneno: 4 de dano.");
    }
    if (mode !== "guard") game.log.unshift(damage ? `${b.enemy.name} causou ${damage} de dano.` : "Você evitou todo o dano.");
    b.guard = b.dodge = b.frozen = false;
    b.barrier = b.weaken = 0;
    const completeTurn = () => {
      if (game.battle !== b || !b.active) return;
      if (b.hp <= 0) {
        b.pendingEnemyTurn = false;
        busy = false;
        finish(false);
      } else delayNextTurn(b, "player");
    };
    const impact = [
      mode === "guard" ? "+12 DEF" : damage ? `−${damage} PV` : "Dano evitado",
      poisonDamage ? "Veneno: −4 PV" : null,
      ...effects,
    ].filter(Boolean).join(" · ");
    // Persist the resolved enemy action so reloading during the animation cannot apply it twice.
    if (b.hp > 0) {
      b.pendingEnemyTurn = false;
      b.nextSide = "player";
      b.nextTurnAt = Date.now() + profile.duration + TURN_DELAY;
      save();
    }
    if (!playCinematic(b, "enemy", label, impact, profile, completeTurn)) {
      render();
      completeTurn();
    }
  }, 550);
}
function spellPower(c, bonus){
  if (c.effect === "heal" || c.effect === "barrier") return c.stat;
  return c.stat + (c.id === "frost" ? Math.floor(bonus / 2) : bonus);
}
function act(id){
  if(paused)return;
  const b = game.battle;
  if (!b?.active || !turn || busy) return;
  if(b.stone){b.stone=false;game.log.unshift("Petrificado: turno perdido.");delayNextTurn(b,"enemy");return;}
  const bonus = stats().attack;
  let damage, healing;
  let defense = b.enemy.defense + (b.enemyGuard || 0);
  b.lastDamage = 0;
  if (id === "slash" || id === "heavy") {
    if (id === "heavy" && b.energy < 2) return;
    b.energy -= id === "heavy" ? 2 : 0;
    damage = (id === "heavy" ? 29 : 18) + equipped("weapon") + bonus;
  } else if (id === "guard") {
    b.guard = true;
    b.energy = Math.min(3, b.energy + 1);
    game.log.unshift("Você se protegeu.");
  } else {
    const c = cards.find(item => item.id === id && item.type === "spell");
    if (!c || !game.unlocked.includes(id) || b.energy < c.energy) return;
    if (c.effect === "heal" && b.hp === b.max) return;
    b.energy -= c.energy;
    const power = spellPower(c, bonus);
    game.log.unshift(`Você usou ${c.name}.`);
    switch (c.effect) {
      case "heal": {
        const restored = Math.min(b.max - b.hp, power);
        b.hp += restored;
        healing = restored;
        game.log.unshift(`Você recuperou ${restored} pontos de vida.`);
        break;
      }
      case "barrier":
        b.barrier = power;
        break;
      default:
        damage = power;
        if (c.effect === "pierce") defense = 0;
        if (c.effect === "burn") damage += 8;
        if (c.effect === "freeze") b.frozen = true;
        if (c.effect === "dodge") b.dodge = true;
        if (c.effect === "weaken") b.weaken = 10;
    }
  }
  if (damage !== undefined) {
    if(b.enemy.weakIds?.includes(id)){damage=Math.ceil(damage*1.3);game.log.unshift("Fraqueza explorada: +30% de dano.");} if(b.enemyPhase && ["slash","heavy"].includes(id)){damage=Math.floor(damage/2);game.log.unshift("O fantasma atravessou parte do golpe.");} b.enemyPhase=false; const dealt = Math.max(5, damage - defense);
    b.lastDamage = dealt;
    b.enemyGuard = 0;
    b.enemy.hp = Math.max(0, b.enemy.hp - dealt);
    game.log.unshift(`Você causou ${dealt} de dano.`);
  }
  busy = true;
  b.pendingEnemyTurn = b.enemy.hp > 0;
  if (b.pendingEnemyTurn) {
    b.nextSide = "enemy";
    b.nextTurnAt = Date.now() + 1360 + TURN_DELAY;
  }
  save();
  renderActions(b, stats());
  const completeTurn = () => {
    if (game.battle !== b || !b.active) return;
    if (b.enemy.hp <= 0) {
      busy = false;
      finish(true);
    } else delayNextTurn(b, "enemy");
  };
  const weaponAttack = id === "slash" || id === "heavy";
  const item = card(weaponAttack ? game.gear.weapon : id === "guard" ? game.gear.armor : id);
  const label = weaponAttack ? `${id === "heavy" ? "Corte pesado" : "Golpe rápido"} · ${item.name}`
    : id === "guard" ? `Defender · ${item.name}` : item.name;
  const effects = {
    burn: "Queimadura", freeze: "Congelamento", dodge: "Esquiva preparada",
    pierce: "Ignorou a defesa", weaken: "Inimigo enfraquecido",
  };
  const impact = damage === undefined ? (
    id === "guard" ? "+12 DEF" : healing !== undefined ? `+${healing} PV` : `Barreira: ${b.barrier} PV`
  ) : [
    `−${b.lastDamage} PV`,
    b.enemy.weakIds?.includes(id) ? "Fraqueza explorada" : null,
    effects[item.effect],
  ].filter(Boolean).join(" · ");
  const profile = playerAnimation(item, id);
  if (!playCinematic(b, "player", label, impact, profile, completeTurn)) {
    render();
    completeTurn();
  }

}
function artwork(id){
  return `<img class="card-art" src="assets/arena/${id}.webp" width="320" height="320" alt="" loading="lazy" decoding="async">`;
}
function cardStat(c, bonus = 0){
  if (c.type === "weapon") return `ATQ +${c.stat}`;
  if (c.type === "armor") return `DEF +${c.stat}`;
  const power = spellPower(c, bonus);
  if (c.effect === "heal") return `Vida +${power}`;
  if (c.effect === "barrier") return `Proteção +${power}`;
  return `Dano ${power}${c.effect === "burn" ? " + 8 de queimadura" : ""}`;
}
const cardGroups = [
  ["Armas", c => c.type === "weapon"],
  ["Curas", c => c.effect === "heal"],
  ["Armaduras", c => c.type === "armor"],
  ["Magias", c => c.type === "spell" && c.effect !== "heal"],
];
const ownsCard = c => game.unlocked.includes(c.id);
const cardLevel = c => c.price ? 1 + Math.floor(c.unlock / 5) : 1;
const cardPrice = c => c.price ? `${c.price} bronze` : "Grátis";
const cardType = c => c.effect === "heal" ? "Cura" : typeLabels[c.type];
const cardEffect = c => c.type === "spell" ? spellEffects[c.effect]
  : c.type === "weapon" ? "Aumenta o dano dos golpes." : "Reduz o dano recebido.";
function canBuyCard(c, level, balance) {
  return Boolean(c.price && !ownsCard(c) && missions() >= c.unlock &&
    level >= cardLevel(c) && balance.bronze >= c.price);
}
function purchaseStatus(c, level, balance) {
  if (ownsCard(c)) return "Na coleção";
  const missing = [];
  if (level < cardLevel(c)) missing.push(`nível ${cardLevel(c)}`);
  if (missions() < c.unlock) missing.push(`${c.unlock} missões concluídas`);
  if (missing.length) return `Requer ${missing.join(" e ")}`;
  if (!c.price) return "Desbloqueio por missões";
  return balance.bronze >= c.price ? "Disponível para compra" : "Bronze insuficiente";
}
function renderCard(c, shop, attributes, balance) {
  const status = shop ? purchaseStatus(c, attributes.level, balance)
    : game.gear[c.type] === c.id && c.type !== "spell" ? "Equipado" : "Na coleção";
  return `<button type="button" class="arena-card catalog-card rarity-${c.rarity.toLowerCase()}" data-card="${c.id}" aria-haspopup="dialog">
    ${artwork(c.id)}
    <span class="card-meta"><span>${cardType(c)}</span><span>${c.rarity}</span></span>
    <strong>${c.name}</strong>
    <span class="card-stat">${cardStat(c, attributes.attack)}</span>
    ${shop ? `<span class="card-price">${cardPrice(c)}</span>` : ""}
    <span class="card-status">${status}</span>
  </button>`;
}
function renderCatalog(container, shop, attributes, balance) {
  const includeOwned = shop && $("showOwnedCards").checked;
  container.innerHTML = cardGroups.map(([label, matches]) => {
    const visible = cards.filter(c => matches(c) && (shop ? includeOwned || !ownsCard(c) : ownsCard(c)));
    const empty = shop ? "Todas as cartas desta categoria já estão na sua coleção." : "Nenhuma carta obtida nesta categoria.";
    return `<section class="card-group">
      <h3 class="arena-section-title">${label}</h3>
      ${visible.length ? `<div class="arena-collection">${visible.map(c => renderCard(c, shop, attributes, balance)).join("")}</div>`
       : `<p class="muted card-group-empty">${empty}</p>`}
    </section>`;
  }).join("");
}
let inspectedCard, inspectionOrigin;
function renderInspection(c, shop, attributes, balance) {
  const requirements = [
    ["Nível mínimo", String(cardLevel(c))],
    ["Preço", cardPrice(c)],
    ["Missões necessárias", String(c.unlock)],
  ];
  if (c.type === "armor") requirements.push(["Resistência", `+${c.stat} DEF`]);
  else if (c.type === "weapon") requirements.push(
    ["Ataque da arma", `+${c.stat} ATQ`],
    ["Golpe rápido", `${18 + c.stat + attributes.attack} de dano`],
    ["Corte pesado", `${29 + c.stat + attributes.attack} de dano`]
  );
  else {
    const power = spellPower(c, attributes.attack);
    requirements.push(
      c.effect === "heal" ? ["Cura", `+${power} PV`]
        : c.effect === "barrier" ? ["Proteção", `${power} PV`]
        : ["Dano", `${power + (c.effect === "burn" ? 8 : 0)} PV`],
      ["Custo por uso", `${c.energy} de energia`]
    );
  }
  $("inspectTitle").textContent = c.name;
  $("inspectArt").src = `assets/arena/${c.id}.webp`;
  $("inspectType").textContent = `${cardType(c)} · ${c.rarity}`;
  $("inspectStats").replaceChildren(...requirements.map(([label, value]) => {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    return row;
  }));
  $("inspectEffect").textContent = cardEffect(c);
  const action = $("inspectAction");
  const owned = ownsCard(c);
  const equipped = game.gear[c.type] === c.id && c.type !== "spell";
  const status = shop ? purchaseStatus(c, attributes.level, balance)
    : equipped ? "Equipado" : c.type === "spell" ? "Disponível nas cartas de ação" : "Na coleção";
  $("inspectStatus").textContent = status;
  action.hidden = shop ? owned || !c.price : !owned || c.type === "spell";
  action.disabled = shop ? !canBuyCard(c, attributes.level, balance) : equipped;
  action.textContent = shop ? "Comprar" : equipped ? "Equipado" : "Equipar";
}
function renderActions(b,s){
  const weapon = card(game.gear.weapon);
  const armor = card(game.gear.armor);
  const actions = [
    {id:"slash",art:weapon.id,name:"Golpe rápido",rarity:"Comum",stat:`Dano ${18+weapon.stat+s.attack}`,effect:"Ataque de arma · sem custo"},
    {id:"heavy",art:weapon.id,name:"Corte pesado",rarity:"Incomum",stat:`Dano ${29+weapon.stat+s.attack}`,effect:"Ataque de arma · 2 de energia",cost:2},
    {id:"guard",art:armor.id,name:"Defender",rarity:armor.rarity,stat:"Defesa +12",effect:"Reduz o próximo golpe e recupera 1 de energia."},
    ...cards.filter(c => c.type === "spell" && game.unlocked.includes(c.id)).map(c => ({
      id:c.id, art:c.id, name:c.name, rarity:c.rarity, stat:cardStat(c,s.attack),
      effect:`${spellEffects[c.effect]} Energia: ${c.energy}.`, cost:c.energy,
      full:c.effect === "heal" && b.hp === b.max
    }))
  ];
  $("actionCards").innerHTML = actions.map(a => {
    const disabled = paused || !turn || busy || b.energy < (a.cost || 0) || a.full;
    return `<button type="button" class="arena-card arena-action rarity-${a.rarity.toLowerCase()}" data-action="${a.id}" ${disabled ? "disabled" : ""}>
      ${artwork(a.art)}
      <span class="card-meta"><span>Ação</span><span>${a.rarity}</span></span>
      <strong>${a.name}</strong>
      <span class="card-stat">${a.stat}</span>
      <small>${a.effect}</small>
    </button>`;
  }).join("");
}
function equip(c){
  game.gear[c.type] = c.id;
  if (c.type !== "spell") game.log.unshift(c.name + " equipado.");
  save();
  render();
}

function render(){
  main=readMain();
  sync();
  const s=stats(),b=game.battle,active=Boolean(b?.active);
  const enemy=b?.enemy||enemyForNext();
  $("arenaPlayerName").textContent=main.player||"Jogador";
  $("arenaLevel").textContent=s.level;
  $("arenaMissions").textContent=missions();
  $("arenaWins").textContent=game.wins;
  const balance = coinBalance();
  for (const [key, label] of [["bronze","Bronze"],["silver","Silver"],["gold","Gold"]]) {
    $(`coin${label}`).textContent = balance[key];
    $(`rewardCoin${label}`).textContent = balance[key];
  }
  $("arenaAttack").textContent=s.attack+equipped("weapon");
  $("arenaDefense").textContent=equipped("armor");
  $("equippedWeapon").textContent=card(game.gear.weapon).name;
  $("equippedArmor").textContent=card(game.gear.armor).name;
  $("shopBronze").textContent = balance.bronze;
  if ($("collection").classList.contains("active")) renderCatalog($("collectionGrid"), false, s, balance);
  if ($("shop").classList.contains("active")) renderCatalog($("shopGrid"), true, s, balance);
  if ($("cardDialog").open && inspectedCard) renderInspection(inspectedCard, inspectionOrigin === "shop", s, balance);
  $("battleLog").replaceChildren(...game.log.slice(0,5).map(message=>{
    const li=document.createElement("li");
    li.textContent=message;
    return li;
  }));
  $("battleBoard").hidden=!active;
  room.hidden = !room.classList.contains("pov-room");
  $("energyText").hidden=!active;
  $("enemyName").textContent=enemy.name;
  let details = $("enemyCombatDetails");
  if (!details) {
    details = document.createElement("p");
    details.id = "enemyCombatDetails";
    details.style.cssText = "font-size:12px;line-height:1.5;margin:6px 0;color:inherit";
    $("enemyName").after(details);
  }
  details.textContent = "Rank " + difficulty(enemy).rank + " · " + difficulty(enemy).ms + " ms · ATQ " + enemy.attack + " · DEF " + (enemy.defense + (b?.enemyGuard || 0)) + (active ? " · " + (b.enemyIntent || "Pronto") : "");
  let heroDetails = $("heroCombatDetails");
  if (!heroDetails) { heroDetails = document.createElement("p"); heroDetails.id = "heroCombatDetails"; $("heroHpText").closest(".arena-hp-label").after(heroDetails); }
  heroDetails.textContent = `Nível ${s.level} · ATQ ${s.attack + equipped("weapon")} · DEF ${equipped("armor")}`;
  details.textContent = `Nível ${enemy.level || 1} · ` + details.textContent;
  const heroArt = $("battleScene").querySelector(".player .portrait");
  if (heroArt.getAttribute("src") !== "assets/arena/mage-full.webp") heroArt.src = "assets/arena/mage-full.webp";
  rearEnemy.src=rearArt[enemy.effect]||rearArt.charge;
  const portrait=`assets/arena/${enemy.art||enemyArt[enemy.name]||"wolf"}.webp`;
  if($("enemyPortrait").getAttribute("src")!==portrait)$("enemyPortrait").src=portrait;
  const region = regions.find(item => item.id === enemy.region);
  const scene = $("battleScene");
  scene.querySelector("h3").textContent = region?.name || "Duelo";
  scene.style.backgroundColor = region?.color || "";
  scene.style.backgroundImage = region ? `url("${regionBackdrop(region.id)}")` : "";
  renderWorld();
  const hp = b?.hp ?? s.hp, max = b?.max ?? s.hp;
  $("heroHpText").textContent=`${hp} / ${max}`;
  $("heroHpBar").style.width=Math.max(0,hp/max*100)+"%";
  $("enemyHpText").textContent=`${enemy.hp} / ${enemy.max}`;
  $("enemyHpBar").style.width=Math.max(0,enemy.hp/enemy.max*100)+"%";
  scene.dataset.phase = active ? (turn ? "player" : "enemy") : "idle";
  scene.toggleAttribute("data-paused", paused);
  const perspective = turn ? "player" : "enemy";
  const path = encounterPerspective(enemy, perspective);
  const cinematic = false;
  scene.dataset.view = "panorama";
  room.toggleAttribute("data-live", active);
  scene.classList.toggle("cinema-ready", cinematic);
  const panorama = region && `assets/cinematic/panoramas/${region.id}.webp`;
  scene.classList.toggle("panorama-ready", Boolean(panorama && panoramicArts.has(panorama)));
  if (panorama && panoramicArts.has(panorama)) scene.style.backgroundImage = `url("${panorama}")`;
  else if (panorama && active) loadPanorama(panorama);
  if (cinematic) {
    const art = `url("${path}")`;
    scene.style.backgroundImage = `${art}, linear-gradient(#080e1bd9,#080e1bd9), ${art}`;
  }
  if (active && enemy.region === "ruins") loadCinematics();
  else if (active) loadDuelPerspectives(enemy);
  updateIdleVideo();
  if(active){
    $("energyText").textContent=`Energia ${b.energy} / 3`;
    $("battleStatus").textContent=b.nextTurnAt ? "Preparando o próximo turno…" : paused?"Combate pausado.":turn?(busy?"Executando sua ação…":"Sua vez. Escolha uma carta."):"O inimigo está atacando…";
    renderActions(b,s);
  }else{
    const results={win:"Vitória! Recompensa recebida.",loss:"Derrota. Tente novamente.",abandoned:"Combate abandonado."};
    $("battleStatus").textContent=results[b?.result]||(b?"Combate encerrado.":"Nenhum combate ativo.");
    $("actionCards").replaceChildren();
  }
}
let paused=false, remaining=30;
const room = $("battleScene").closest(".arena-battle");
const idleVideo = document.createElement("video");
idleVideo.className = "cinema-idle";
idleVideo.hidden = true;
idleVideo.loop = idleVideo.muted = idleVideo.playsInline = true;
idleVideo.setAttribute("aria-hidden", "true");
$("battleScene").prepend(idleVideo);
const roomStyle = document.createElement("style");
roomStyle.textContent = `
.arena-battle.pov-room {position:fixed;inset:0;z-index:1000;overflow:auto;background:#080e1b;padding: max(12px,env(safe-area-inset-top)) 12px max(16px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
.pov-room .battle-scene {flex:1;min-height:280px;display:flex;flex-direction:column;background:linear-gradient(0deg,#070d19bb,transparent 70%),url('assets/arena/ruins.webp') center/cover}
.pov-room .arena-combatants {display:flex;flex-direction:column-reverse;align-items:center;justify-content:space-between;flex:1;gap:12px}
.pov-room .arena-combatant.enemy {width:min(85%,340px);background:#080e1b66;border:0}
.pov-room .enemy .portrait {width:min(48vw,230px);height:auto;aspect-ratio:1;object-fit:contain;display:block;margin:auto;border:0;border-radius:20%;mix-blend-mode:normal}
.pov-room .arena-combatant.player {width:min(100%,440px);padding:8px;background:#080e1bcc}
.pov-room .player .portrait {display:none}
.pov-room .arena-actions {display:flex;overflow-x:auto;gap:8px;padding-bottom:8px;scroll-snap-type:x proximity}
.pov-room .arena-action {flex:0 0 132px;scroll-snap-align:start}
.pov-room .arena-action .card-art {max-height:90px;object-fit:contain}
.pov-room .arena-controls {flex:none}
.pov-room .pov-exit {display:block}
.pov-exit {display:none;align-self:flex-end;background:#17253a;color:white;border:1px solid #567;border-radius:8px;padding:8px}
.pov-loading {position:fixed;inset:0;z-index:1100;background:linear-gradient(#080d19cc,#080d19ee),url('assets/arena/ruins.webp') center/cover;display:grid;place-content:center;text-align:center;color:#e6f4ff;padding:24px}
.pov-loading[hidden] {display:none}
.pov-loading progress {width:220px;max-width:80vw;accent-color:#63baff}
`;
roomStyle.textContent += "\n.arena-battle.pov-room{padding:0;overflow:hidden;display:block;isolation:isolate}\n.pov-room .battle-scene{position:absolute;inset:0;min-height:0;border:0;border-radius:0;background-size:cover!important;background-position:center!important;overflow:hidden}\n.pov-room .battle-scene>h3{position:absolute;top:calc(env(safe-area-inset-top) + 58px);left:0;right:0;text-align:center;z-index:3;font-size:12px}\n.pov-room .arena-combatants{position:absolute;inset:0;display:block;perspective:650px}\n.pov-room .arena-combatant.player,.pov-room .arena-combatant.enemy{position:absolute;inset:auto;width:100%;padding:0;background:none;border:0;pointer-events:none}\n.pov-room .arena-combatant .portrait{position:absolute;display:block;object-fit:contain;border:0;border-radius:0;max-width:none;filter:drop-shadow(0 12px 12px #0009);transition:width .35s,left .35s,top .35s,opacity .35s;transform:translateX(-50%);height:auto;aspect-ratio:1}\n.pov-room .arena-combatant{height:100%}\n.pov-room .arena-combatant h4,.pov-room .arena-hp,.pov-room .arena-hp-label,.pov-room #enemyCombatDetails{position:relative;z-index:4;margin:3px 12px;width:calc(100% - 24px);font-size:11px}\n.pov-room .arena-combatant.player{top:0;left:0;width:48%}\n.pov-room .arena-combatant.enemy{top:0;right:0;width:48%}\n.pov-room .arena-combatant h4{margin-top:calc(env(safe-area-inset-top) + 88px)}\n.pov-room .battle-scene[data-phase=player] .player .portrait,.pov-room .battle-scene[data-phase=enemy] .enemy .portrait{width:min(76vw,400px);left:50%;top:43%;z-index:2;filter:brightness(.55) drop-shadow(0 12px 12px #000)}\n.pov-room .battle-scene[data-phase=player] .enemy .portrait,.pov-room .battle-scene[data-phase=enemy] .player .portrait{width:min(43vw,230px);left:50%;top:24%;z-index:1}\n.pov-room .arena-controls{position:absolute;bottom:0;left:0;right:0;z-index:5;background:linear-gradient(transparent,#070d19e8 35%);padding:12px 8px calc(8px + env(safe-area-inset-bottom))}\n.pov-room .arena-action{flex-basis:104px}.pov-room .arena-action .card-art{max-height:60px}.pov-room .arena-action small{display:none}\n.pov-room .arena-section-title{display:none}\n.pov-room .camera-toolbar{position:absolute;top:env(safe-area-inset-top);left:8px;right:8px;z-index:6}\n";
roomStyle.textContent += "html.duel-locked,body.duel-locked{overflow:hidden!important;overscroll-behavior:none!important} .arena-battle.pov-room{position:fixed!important;inset:0!important;width:100%!important;height:100dvh!important;max-width:none!important;margin:0!important;box-sizing:border-box;touch-action:none;overscroll-behavior:none;background:#080e1b!important;z-index:2147483000!important} .pov-room .arena-actions{touch-action:pan-x;overscroll-behavior:contain} .pov-room .arena-combatant .portrait{object-fit:contain!important;aspect-ratio:1;max-height:24dvh!important;width:min(38vw,24dvh)!important;top:28%!important;left:50%!important} .pov-room .battle-scene[data-phase=player] .player .portrait,.pov-room .battle-scene[data-phase=enemy] .enemy .portrait{top:51%!important;width:min(44vw,27dvh)!important;max-height:27dvh!important} .pov-room .battle-scene[data-phase=player] .enemy .portrait,.pov-room .battle-scene[data-phase=enemy] .player .portrait{top:24%!important} .pov-loading{z-index:2147483100!important}";
roomStyle.textContent += ".pov-room .arena-combatants{perspective:none}.pov-room .arena-combatant.player,.pov-room .arena-combatant.enemy{height:100%;width:48%;overflow:visible}.pov-room .battle-scene[data-phase=player] .player,.pov-room .battle-scene[data-phase=enemy] .enemy{z-index:2}.pov-room .battle-scene[data-phase=player] .enemy,.pov-room .battle-scene[data-phase=enemy] .player{z-index:1}.pov-room .battle-scene[data-phase=player] .player .portrait,.pov-room .battle-scene[data-phase=enemy] .enemy .portrait{top:39%!important;left:0!important;width:min(85vw,65dvh)!important;max-height:none!important;transform:translateX(-35%);filter:brightness(.55) drop-shadow(0 8px 12px #000);clip-path:inset(0 0 25% 0)}.pov-room .battle-scene[data-phase=enemy] .enemy .portrait{left:100%!important;transform:translateX(-65%)}.pov-room .battle-scene[data-phase=player] .enemy .portrait,.pov-room .battle-scene[data-phase=enemy] .player .portrait{top:28%!important;left:50%!important;width:min(35vw,25dvh)!important;max-height:25dvh!important;transform:translateX(-50%);filter:drop-shadow(0 8px 8px #0009)}.pov-room .arena-combatant h4,.pov-room .arena-hp,.pov-room .arena-hp-label,.pov-room #enemyCombatDetails{z-index:5}.pov-room .arena-controls{z-index:8}.pov-room .camera-toolbar{z-index:9}";
roomStyle.textContent += ".pov-room .ots-rear{display:none;position:absolute;pointer-events:none;bottom:0;width:min(62vw,48dvh);height:auto;z-index:3;filter:drop-shadow(0 0 12px #0009)}.pov-room .battle-scene[data-phase=player] .ots-hero{display:block;left:-9vw}.pov-room .battle-scene[data-phase=enemy] .ots-enemy{display:block;right:-9vw}.pov-room .battle-scene[data-phase=player] .player .portrait,.pov-room .battle-scene[data-phase=enemy] .enemy .portrait{visibility:hidden}.pov-room .arena-controls{z-index:8}.pov-room .battle-scene[data-phase=player] .enemy .portrait,.pov-room .battle-scene[data-phase=enemy] .player .portrait{top:29%!important;width:min(40vw,28dvh)!important;max-height:28dvh!important} .pov-room .ots-rear{bottom:18dvh}";
roomStyle.textContent += `
.arena-battle.pov-room {
  border: 0 !important;
  border-radius: 0 !important;
}
.pov-room .battle-scene.cinema-ready {
  background-size: contain, cover, cover !important;
  background-position: center !important;
  background-repeat: no-repeat;
  background-color: #080e1b !important;
}
@media (orientation: landscape) {
  .pov-room .battle-scene.cinema-ready { background-size: contain, cover, cover !important; }
}
.pov-room[data-live] :is(.arena-turn) {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: 0 !important;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.arena-battle.pov-room .camera-toolbar {
  justify-content: flex-end;
  top: max(8px, env(safe-area-inset-top));
  left: max(8px, env(safe-area-inset-left));
  right: max(8px, env(safe-area-inset-right));
}
.pov-room .arena-controls {
  padding-left: max(8px, env(safe-area-inset-left));
  padding-right: max(8px, env(safe-area-inset-right));
}
.battle-scene.cinema-ready .portrait,.battle-scene.cinema-ready .ots-rear{visibility:hidden!important}
.cinema-attack{position:fixed;inset:0;z-index:2147483200;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse,#162138,#080e1b 68%);touch-action:none}
.cinema-attack img,.cinema-attack video{width:100%;height:100%;min-height:0;position:absolute;inset:0;object-fit:cover}
.cinema-attack .cinema-caption,.cinema-attack .cinema-card{display:none!important}
.pov-room .ots-rear{width:min(45vw,35dvh)!important;bottom:23dvh!important}
.pov-room .battle-scene[data-phase=player] .ots-hero{left:0!important}
.pov-room .battle-scene[data-phase=enemy] .ots-enemy{right:0!important}
.cinema-caption{position:absolute;bottom:max(8%,env(safe-area-inset-bottom));left:12px;right:12px;text-align:center;color:white;font-size:clamp(1rem,4vw,1.75rem);text-shadow:0 2px 8px #000}
.cinema-caption span{display:table;margin:4px auto;padding:6px 12px;border-radius:8px;background:#080e1be6}
.cinema-effect{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.cinema-particle{position:absolute;left:50%;top:46%;width:min(44vw,240px);height:min(44vw,240px);margin:0;opacity:0;mix-blend-mode:screen;will-change:transform,opacity}
.cinema-attack img.cinema-card{position:absolute;left:max(12px,env(safe-area-inset-left));top:max(14px,env(safe-area-inset-top));width:clamp(60px,19vw,125px);height:auto;aspect-ratio:1;border:1px solid #bdcee9;border-radius:10px;box-shadow:0 4px 24px #01040c;z-index:1}
.cinema-caption{z-index:2}

.cinema-idle {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
}
.cinema-idle[hidden] { display: none; }
@media (orientation: landscape) {
  .cinema-idle { object-fit: contain; }
}

@media (prefers-reduced-motion: no-preference) {
  .pov-room .battle-scene:not(.cinema-ready):not([data-phase="idle"]) :is(.portrait, .ots-rear) {
    animation: duel-idle 3.8s ease-in-out infinite;
    transform-origin: 50% 80%;
  }
  .pov-room .battle-scene:not(.cinema-ready) :is(.enemy .portrait, .ots-enemy) {
    animation-duration: 4.7s;
    animation-delay: -1.1s;
  }

  .pov-room[inert] :is(.portrait, .ots-rear),
  .pov-room [data-paused] :is(.portrait, .ots-rear) {
    animation-play-state: paused !important;
  }

  @keyframes duel-idle {
    0%, 100% { translate: 0 0; rotate: 0deg; scale: 1; }
    44% { translate: 0 -0.8%; rotate: 0.22deg; scale: 1.005 1.02; }
    72% { translate: 0.4% -0.25%; rotate: -0.24deg; scale: 1.008 1.005; }
  }
}
`;
roomStyle.textContent += `
/* Fixed panoramic arena: identical composition for every turn and region. */
.pov-room .battle-scene .ots-rear,.pov-room .cinema-idle{display:none!important}
.pov-room .battle-scene>h3{top:max(6px,env(safe-area-inset-top));left:35%;right:35%;font-size:11px}
.pov-room .arena-combatants{max-width:none;margin:0}
.pov-room .arena-combatant.player,.pov-room .arena-combatant.enemy{top:0;width:42%;height:100%;z-index:2!important}
.pov-room .arena-combatant.player{left:max(8px,env(safe-area-inset-left))}
.pov-room .arena-combatant.enemy{right:max(8px,env(safe-area-inset-right))}
.pov-room .arena-combatant h4{margin-top: max(12px,env(safe-area-inset-top));min-height:0;font-size:13px}
.pov-room .arena-combatant :is(h4,.arena-hp,.arena-hp-label,#enemyCombatDetails,#heroCombatDetails){width: min(100%,220px);margin-left:0;margin-right:0;position:relative;z-index:5;text-shadow:0 1px 4px black}
.pov-room .arena-combatant.enemy :is(h4,.arena-hp,.arena-hp-label,#enemyCombatDetails){margin-left:auto;text-align:right}
.pov-room #heroCombatDetails,.pov-room #enemyCombatDetails{font-size:10px!important;line-height:1.3!important;margin-top:3px!important}
.pov-room .battle-scene[data-phase] .arena-combatant .portrait{display:block!important;visibility:visible!important;top:26%!important;left:50%!important;width:min(38vw,52dvh)!important;height:44dvh!important;max-height:44dvh!important;aspect-ratio:auto;object-fit:contain!important;transform:translateX(-50%)!important;clip-path:none!important;filter:drop-shadow(0 8px 12px #0009)!important;z-index:1!important;margin:0!important}
.pov-room .battle-scene[data-phase] .player .portrait{height:48dvh!important;max-height:48dvh!important;top:23%!important}
.arena-battle.pov-room .camera-toolbar{top:auto;bottom:max(8px,env(safe-area-inset-bottom));left:auto;right:max(8px,env(safe-area-inset-right));width:auto;max-width:30%;justify-content:flex-end;gap:3px}
.pov-room .camera-toolbar button{min-width:34px!important;min-height:34px!important;padding:4px!important}
.pov-room .camera-toolbar .turn-clock{font-size:10px;width:100%;text-align:right}
.pov-room .arena-controls{padding-right:max(8px,env(safe-area-inset-right));padding-bottom:8px}
.pov-room .arena-actions{justify-content:safe center}
@media(orientation:landscape){.pov-room .arena-controls{left:12%;right:25%}.pov-room .arena-action{flex-basis:84px!important;min-width:72px}.pov-room .arena-action .card-art{max-height:42px!important}}
`;
roomStyle.textContent += `
.pov-room .battle-scene.panorama-ready .portrait{display:none!important}
.pov-room .battle-scene.panorama-ready{background-size:cover!important;background-position:center!important}
@media(orientation:landscape){
.pov-room .arena-controls{left:8%;right:23%;padding-top:4px;background:linear-gradient(transparent,#070d19aa)}
.pov-room .arena-action{height: min(25dvh,110px)!important;min-height:0!important;padding:4px!important;gap:2px!important;display:flex!important;flex-direction:column!important;justify-content:flex-start!important}
.pov-room .arena-action .card-meta{display:none!important}
.pov-room .arena-action .card-art{height: min(10dvh,40px)!important;max-height:40px!important;min-height:0!important}
.pov-room .arena-action strong{font-size:11px!important;line-height:1.1!important}
.pov-room .arena-action .card-stat{font-size:10px!important;line-height:1.1!important}
}
`;
document.head.append(roomStyle);

const cinemaDirectory = "assets/cinematic/";
const cinemaVersion = "?v=1";
const combatVideoVersion = "?v=2";
const idleVideoVersion = "?v=3";
const encounterKeys = new Set([
  "ruins", "forest", "village", "valley", "cave", "mountain", "kingdom", "abyss",
  "legacy-wolf", "legacy-sentinel", "legacy-knight", "legacy-guardian",
]);
const combatantKey = enemy => enemy.region || `legacy-${enemyArt[enemy.name]}`;
function encounterPerspective(enemy, side) {
  const key = combatantKey(enemy);
  return encounterKeys.has(key) ? cinemaDirectory + `duels/${key}-${side}.webp` + cinemaVersion : null;
}
const panoramicArts = new Set(), panoramaAttempts = new Set();
function loadPanorama(path) {
  if (panoramaAttempts.has(path)) return;
  panoramaAttempts.add(path);
  const img = new Image();
  img.onload = () => { panoramicArts.add(path); if (game.battle?.active) render(); };
  img.src = path;
}
const readyPerspectives = new Set();
const perspectiveLoads = new Map();
function loadPerspective(path) {
  if (!path || readyPerspectives.has(path)) return Promise.resolve();
  if (perspectiveLoads.has(path)) return perspectiveLoads.get(path);
  const pending = new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      readyPerspectives.add(path);
      perspectiveLoads.delete(path);
      if (game.battle?.active && encounterPerspective(game.battle.enemy, turn ? "player" : "enemy") === path) render();
      resolve();
    };
    image.onerror = () => {
      perspectiveLoads.delete(path);
      resolve();
    };
    image.src = path;
  });
  perspectiveLoads.set(path, pending);
  return pending;
}
function loadDuelPerspectives(enemy) {
  return Promise.all(["player","enemy"].map(side => loadPerspective(encounterPerspective(enemy, side))));
}
let cinematicPreload;
const trollClips = {
  slash: { file: "troll-slash-30.mp4", impact: 27 / 30 },
  strike: { file: "troll-strike-30.mp4", impact: 27 / 30 },
};
const loadedTrollClips = new Map();
const interpolatedClipImpact = 18 / 30;
async function fetchCombatClip(file, version = combatVideoVersion) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);
  try {
    const response = await fetch(cinemaDirectory + file + version, {signal:controller.signal});
    return response.ok ? await response.blob() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let idleClip, idleObjectURL, idlePending;
function updateIdleVideo() {
  const battle = game.battle;
  const key = battle?.active && combatantKey(battle.enemy);
  const enabled = false;
  const next = enabled ? `idle/${key}-${turn ? "player" : "enemy"}.mp4` : null;
  if (next !== idleClip) {
    idleClip = next;
    idlePending = null;
    idleVideo.hidden = true;
    idleVideo.pause();
    if (idleObjectURL) {
      idleVideo.removeAttribute("src");
      idleVideo.load();
      URL.revokeObjectURL(idleObjectURL);
      idleObjectURL = null;
    }
  }
  if (!next || paused || room.inert || document.hidden) {
    idleVideo.pause();
    return;
  }
  if (idleObjectURL) {
    if (idleVideo.paused) idleVideo.play().catch(() => { idleVideo.hidden = true; });
  } else if (!idlePending) {
    const pending = fetchCombatClip(next, idleVideoVersion);
    idlePending = pending;
    pending.then(blob => {
      if (idlePending !== pending || idleClip !== next || !blob) return;
      idleObjectURL = URL.createObjectURL(blob);
      idleVideo.src = idleObjectURL;
      updateIdleVideo();
    });
  }
}
idleVideo.addEventListener("playing", () => { idleVideo.hidden = false; });
reducedMotion.addEventListener("change", updateIdleVideo);
document.addEventListener("visibilitychange", updateIdleVideo);

function loadCinematics() {
  if (cinematicPreload) return cinematicPreload;
  cinematicPreload = Promise.all([
    loadDuelPerspectives({region:"ruins"}),
    ...Object.values(trollClips).map(async ({file}) => {
      const blob = await fetchCombatClip(file);
      if (blob) loadedTrollClips.set(file, blob);
    })
  ]);
  return cinematicPreload;
}

// Each card and enemy action defines its own color, motion and impact shape.
const cardAnimations = {
  sword: ["#9cceff", "slash", 1, -25], runic: ["#8fffdc", "orbit", 3, 16],
  storm: ["#fff18e", "bolt", 3, -35], iceblade: ["#80f2ff", "shards", 4, -20],
  eclipse: ["#d995ff", "vortex", 2, 35], obsidianblade: ["#bb8aff", "slash", 2, 58],
  crimson: ["#ff6254", "rain", 4, -45], royal: ["#ffd581", "lance", 2, -16],
  crescent: ["#d0d9ff", "orbit", 2, -65], abyss: ["#b66bfb", "collapse", 4, 0],
  leather: ["#dfb88d", "ward", 1, 0], chainmail: ["#a6e9e0", "orbit", 4, 0],
  cloak: ["#c394fb", "vortex", 3, -35], plate: ["#b9d6ff", "ward", 3, 0],
  dragonscale: ["#ff7957", "orbit", 3, 35], shield: ["#b4f0fc", "burst", 2, 0],
  icearmor: ["#9bf6ff", "shards", 5, 10], hunter: ["#caa8ff", "dash", 2, -22],
  aurora: ["#a4fad6", "rise", 5, 15], obsidianarmor: ["#ae7bd6", "collapse", 2, 0],
  heal: ["#80ffbb", "rise", 4, 0], frost: ["#8feaff", "lance", 2, -12],
  lightning: ["#fff2a1", "bolt", 5, -22], spectral: ["#ec91ff", "rise", 5, -6],
  iceprison: ["#73e1ff", "shards", 6, 0], shadowstep: ["#b48bff", "dash", 3, -9],
  barrier: ["#a6b7ff", "ward", 4, 0], solar: ["#ffce76", "burst", 4, 0],
  gravity: ["#c991ff", "vortex", 5, 15], meteors: ["#ff9566", "rain", 6, 30],
};
const enemyAnimations = {
  regen: ["#a8f797", "rise", 5, -12], poison: ["#c0ef78", "orbit", 4, -10],
  phase: ["#d1efff", "dash", 5, 30], stone: ["#efd29e", "collapse", 5, 20],
  charge: ["#ff9b60", "lance", 4, 17], ice: ["#88dcff", "shards", 5, 40],
  drain: ["#ff7fa2", "vortex", 6, -30], inferno: ["#ff723d", "rain", 6, -24],
};
const motionPatterns = {
  slash: {shape:"line", from:[-66,25,-45,.24], to:[65,-39,34,1.25]},
  orbit: {shape:"ring", from:[-30,12,-90,.4], to:[32,-23,100,1.23]},
  bolt: {shape:"line", from:[10,-105,80,1.3], to:[8,38,85,.38]},
  shards: {shape:"line", from:[-4,15,75,.19], to:[58,-44,145,1.08]},
  vortex: {shape:"ring", from:[38,-16,-80,1.25], to:[0,0,105,.22]},
  rain: {shape:"line", from:[-65,-95,50,.65], to:[35,52,42,1.25]},
  lance: {shape:"line", from:[-110,14,0,.35], to:[82,-8,0,1.25]},
  collapse: {shape:"ring", from:[0,0,0,1.7], to:[0,0,42,.15]},
  ward: {shape:"ring", from:[0,12,0,.2], to:[0,-4,0,1.4]},
  burst: {shape:"glow", from:[0,0,0,.15], to:[0,0,40,2.2]},
  dash: {shape:"glow", from:[-88,28,-15,.48], to:[85,-25,30,1.02]},
  rise: {shape:"glow", from:[0,60,0,.45], to:[0,-65,0,1]},
};
function playerAnimation(item, action) {
  const [color, pattern, count, angle] = cardAnimations[item.id] || cardAnimations.sword;
  const heavy = action === "heavy";
  const id = `${item.id}-${action}`;
  const clip = item.type === "weapon" || item.type === "spell" || action === "guard"
    ? {file:`cards/${item.type === "spell" ? item.id : id}.mp4`, impact:interpolatedClipImpact}
    : null;
  return {
    color, pattern, count: heavy ? count + 2 : count, angle: heavy ? angle + 42 : angle,
    duration: heavy ? 1360 : 1080, art: item.id,
    clip,
    id,
  };
}
const enemyMoveNames = {
  ruins: {attack:"Ataque normal", guard:"Guarda de antebraços", counter:"Gancho do Troll", regen:"Regeneração"},
  forest: {attack:"Setas Arcanas", guard:"Véu de Espinhos", counter:"Chicote Arcano", poison:"Maldição Venenosa"},
  village: {attack:"Garras Espectrais", guard:"Manto de Névoa", counter:"Emboscada Espectral", phase:"Intangibilidade"},
  valley: {attack:"Chicotada de Cauda", guard:"Espiral da Serpente", counter:"Bote das Serpentes", stone:"Petrificação"},
  cave: {attack:"Corte de Machado", guard:"Bloqueio de Obsidiana", counter:"Revanche do Machado", charge:"Investida Devastadora"},
  mountain: {attack:"Garra da Geada", guard:"Guarda das Asas", counter:"Cauda Glacial", ice:"Sopro Glacial"},
  kingdom: {attack:"Estocada Rubra", guard:"Manto Rubro", counter:"Riposta Carmesim", drain:"Roubo de Vida"},
  abyss: {attack:"Projétil Infernal", guard:"Muralha de Fogo", counter:"Arco de Brasas", inferno:"Chamas Infernais", summon:"Invocação das Sombras"},
  "legacy-wolf": {attack:"Garra do Lobo", guard:"Postura Defensiva", counter:"Mordida de Reação"},
  "legacy-sentinel": {attack:"Varredura de Lança", guard:"Escudo da Sentinela", counter:"Estocada Sombria"},
  "legacy-knight": {attack:"Corte Corrompido", guard:"Guarda de Espada", counter:"Riposta Corrompida"},
  "legacy-guardian": {attack:"Garras do Abismo", guard:"Manto das Trevas", counter:"Varredura Sombria"},
};
function enemyAnimation(enemy, technique) {
  const key = combatantKey(enemy);
  const names = enemyMoveNames[key];
  const id = `${key}-${technique}`;
  const [color, signature, count, angle] = enemyAnimations[enemy.effect] || enemyAnimations.charge;
  const guard = technique === "guard";
  const counter = technique === "counter";
  const clip = key === "ruins" && technique === "attack" ? trollClips.strike
    : names?.[technique] ? {file:`enemies/${id}.mp4`, impact:interpolatedClipImpact}
    : null;
  const defaultLabels = {attack:"Ataque normal", guard:"Defendendo", counter:"Contra-ataque"};
  return {
    color, pattern: guard ? "ward" : counter ? "slash" : signature,
    count: guard ? 2 : count, angle, duration: clip === trollClips.strike ? 1340 : 1200,
    clip, id, label: names?.[technique] || defaultLabels[technique] || enemy.spell,
  };
}
function animateAttackEffects(layer, profile, side, impactAt, duration) {
  const {shape, from, to} = motionPatterns[profile.pattern];
  const gradients = {
    line: `radial-gradient(ellipse 48% 11% at center, white, ${profile.color} 36%, transparent 95%)`,
    ring: `radial-gradient(circle, transparent 34%, ${profile.color} 43%, #fff 46%, transparent 53%)`,
    glow: `radial-gradient(ellipse at center, white, ${profile.color} 24%, transparent 68%)`,
  };
  const direction = side === "enemy" ? -1 : 1;
  const step = Math.min(85, impactAt / (profile.count + 2));
  for (let index = 0; index < profile.count; index++) {
    const particle = document.createElement("span");
    particle.className = "cinema-particle";
    particle.style.background = gradients[shape];
    layer.append(particle);
    const spread = (index - (profile.count - 1) / 2) * 16;
    const transform = ([x,y,angle,scale]) =>
      `translate(-50%,-50%) translate(${x * direction + spread}%,${y + spread / 2}%) rotate(${(angle + profile.angle + spread) * direction}deg) scale(${scale})`;
    const delay = Math.max(0, impactAt - 260 - step * (profile.count - index - 1));
    particle.animate([
      {opacity:0, transform:transform(from)},
      {opacity:.9, offset:.58},
      {opacity:0, transform:transform(to)},
    ], {delay, duration:Math.min(630, duration - delay), easing:"ease-out"});
  }
}
function playCinematic(battle, side, label, impact, profile, complete) {
  if (!room.classList.contains("pov-room") || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const troll = battle.enemy.region === "ruins";
  const clip = troll && profile.id === "sword-slash" ? trollClips.slash : profile.clip;
  const preloadedClip = clip && loadedTrollClips.get(clip.file);
  const overlay = document.createElement("div");
  overlay.className = "cinema-attack";
  overlay.dataset.animation = profile.id;
  const image = new Image();
  image.alt = "";
  const effectLayer = document.createElement("div");
  effectLayer.className = "cinema-effect";
  effectLayer.setAttribute("aria-hidden", "true");
  const caption = document.createElement("div");
  caption.className = "cinema-caption";
  caption.setAttribute("role", "status");
  const title = document.createElement("span");
  title.textContent = label;
  caption.append(title);
  overlay.append(effectLayer, caption);
  room.inert = true;
  updateIdleVideo();
  document.body.append(overlay);

  let impactShown = false;
  const showImpact = () => {
    if (impactShown || game.battle !== battle || !battle.active) return;
    impactShown = true;
    const result = document.createElement("span");
    result.textContent = impact;
    caption.append(result);
    render();
  };
  const close = () => {
    showImpact();
    complete();
    overlay.remove();
    room.inert = false;
    updateIdleVideo();
  };
  const playEffects = () => {
    const duration = profile.duration;
    const impactAt = Math.round(duration * .48);
    const startAnimation = () => {
      clearTimeout(loadTimeout);
      image.onload = image.onerror = null;
      image.animate([
        {transform:"scale(1)"},
        {transform:`scale(1.045) translateX(${side === "player" ? "-2%" : "2%"})`, offset:.48},
        {transform:"scale(1)"},
      ], {duration, easing:"ease-in-out"});
      animateAttackEffects(effectLayer, profile, side, impactAt, duration);
      setTimeout(showImpact, impactAt);
      setTimeout(close, duration);
    };
    const loadTimeout = setTimeout(startAnimation, 1000);
    image.onload = image.onerror = startAnimation;
    overlay.prepend(image);
    const art = encounterPerspective(battle.enemy, side);
    image.src = readyPerspectives.has(art) ? art : regionBackdrop(battle.enemy.region);
  };

  if (!clip) playEffects();
  else if (preloadedClip) playCombatClip(overlay, preloadedClip, clip.impact, showImpact, close, playEffects);
  else {
    const loading = document.createElement("span");
    loading.textContent = "Carregando animação…";
    caption.append(loading);
    fetchCombatClip(clip.file).then(blob => {
      loading.remove();
      if (blob) playCombatClip(overlay, blob, clip.impact, showImpact, close, playEffects);
      else playEffects();
    });
  }
  return true;
}

function playCombatClip(overlay, clip, impactSeconds, impact, complete, fallback) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  const url = URL.createObjectURL(clip);
  const hasVideoFrames = typeof video.requestVideoFrameCallback === "function";
  let frame, disposed = false;
  const release = () => {
    if (disposed) return false;
    disposed = true;
    clearTimeout(watchdog);
    if (frame !== undefined) {
      if (hasVideoFrames) video.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
    }
    video.onended = video.onerror = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
    URL.revokeObjectURL(url);
    return true;
  };
  const fallBackToEffects = () => { if (release()) fallback(); };
  const watchdog = setTimeout(fallBackToEffects, 3000);
  const watchFrame = (_, metadata) => {
    if ((metadata?.mediaTime ?? video.currentTime) >= impactSeconds - .001) impact();
    else subscribe();
  };
  const subscribe = () => {
    frame = hasVideoFrames ? video.requestVideoFrameCallback(watchFrame) : requestAnimationFrame(watchFrame);
  };
  video.onended = () => { if (release()) complete(); };
  video.onerror = fallBackToEffects;
  video.src = url;
  overlay.prepend(video);
  subscribe();
  video.play().catch(fallBackToEffects);
}
const rearArt={"hero":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%2324324b%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%2324324b%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M91%20110L78%2062%20110%2072%20120%2040%20148%2065%20180%2043%20185%2069%20220%2058%20207%20124%20185%20151%20112%20145Z%22%20fill%3D%22%23151c2a%22%20stroke%3D%22%2353617a%22%20stroke-width%3D%223%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","regen":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%2359604b%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%2359604b%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","poison":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%2345285e%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%2345285e%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","phase":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%238b9eb5%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%238b9eb5%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","stone":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23315f49%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%23315f49%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20110Q25%2045%2065%2025M120%2090Q85%2010%20125%2012M180%2090Q215%2010%20175%2012M200%20110Q275%2045%20235%2025%22%20fill%3D%22none%22%20stroke%3D%22%23547a4d%22%20stroke-width%3D%2218%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","charge":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%2354434b%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M100%20100Q40%2060%2052%2012L130%2077M200%20100Q260%2060%20248%2012L170%2077%22%20fill%3D%22%23514b52%22%20stroke%3D%22%23151521%22%20stroke-width%3D%228%22%2F%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%2354434b%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","ice":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23416d91%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M100%20100Q40%2060%2052%2012L130%2077M200%20100Q260%2060%20248%2012L170%2077%22%20fill%3D%22%23514b52%22%20stroke%3D%22%23151521%22%20stroke-width%3D%228%22%2F%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%23416d91%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","drain":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23542637%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%23542637%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E","inferno":"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20300%20360%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%236b2832%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23080b13%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%22M100%20100Q40%2060%2052%2012L130%2077M200%20100Q260%2060%20248%2012L170%2077%22%20fill%3D%22%23514b52%22%20stroke%3D%22%23151521%22%20stroke-width%3D%228%22%2F%3E%3Cpath%20d%3D%22M110%20135L100%20165Q32%20174%200%20245L0%20360H300V245Q268%20174%20200%20165L190%20135Z%22%20fill%3D%22url(%23g)%22%20stroke%3D%22%23111722%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M96%2090Q95%2045%20150%2042Q205%2045%20204%2090L195%20138Q150%20177%20105%20138Z%22%20fill%3D%22%236b2832%22%20stroke%3D%22%23141923%22%20stroke-width%3D%225%22%2F%3E%3Cpath%20d%3D%22M100%20165L150%20205%20200%20165M150%20205L150%20360M20%20245L90%20205M280%20245L210%20205%22%20fill%3D%22none%22%20stroke%3D%22%238490a5%22%20stroke-opacity%3D%22.38%22%20stroke-width%3D%224%22%2F%3E%3Cpath%20d%3D%22M0%20310Q70%20230%20100%20220L150%20360H0M300%20310Q230%20230%20200%20220L150%20360H300%22%20fill%3D%22%23080b13%22%20opacity%3D%22.35%22%2F%3E%3C%2Fsvg%3E"};
const rearHero=document.createElement("img"),rearEnemy=document.createElement("img");
rearHero.className="ots-rear ots-hero";rearEnemy.className="ots-rear ots-enemy";rearHero.alt=rearEnemy.alt="";rearHero.src=rearArt.hero;rearEnemy.src=rearArt.charge;$("battleScene").append(rearHero,rearEnemy);
const roomMarker=document.createComment("battle-room-home");room.before(roomMarker);
let locked = false, scrollBefore = 0, focusBefore;
const mainShell = room.closest("main");
function syncRoomLock() {
  const active = room.classList.contains("pov-room");
  if (active === locked) return;
  locked = active;
  room.hidden = !active;
  document.documentElement.classList.toggle("duel-locked", active);
  document.body.classList.toggle("duel-locked", active);
  if (active) {
    scrollBefore = window.scrollY;
    focusBefore = document.activeElement;
    document.body.append(room);
    mainShell.inert = true;
    document.body.style.position = "fixed";
    document.body.style.top = -scrollBefore + "px";
    document.body.style.width = "100%";
    exitRoom.focus({preventScroll:true});
  } else {
    roomMarker.after(room);
    mainShell.inert = false;
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.width = "";
    window.scrollTo(0, scrollBefore);
    const destination = focusBefore?.disabled || focusBefore?.hidden ? $("worldBattleBtn") : focusBefore;
    destination?.focus({preventScroll:true});
  }
}
new MutationObserver(syncRoomLock).observe(room,{attributes:true,attributeFilter:["class"]});
room.addEventListener("touchmove",e=>{if(locked&&!e.target.closest(".arena-actions"))e.preventDefault();},{passive:false});
syncRoomLock();
const exitRoom = document.createElement("button");
exitRoom.className="pov-exit";exitRoom.type="button";exitRoom.textContent="Voltar ao mapa";
room.prepend(exitRoom);
exitRoom.textContent="Sair";
exitRoom.onclick=()=>{if(game.battle?.active && !confirm("Abandonar a batalha?"))return;if(game.battle?.active){game.battle.active=false;game.battle.pendingEnemyTurn=false;game.battle.result="abandoned";save();}paused=false;room.classList.remove("pov-room");render();};
const toolbar=document.createElement("div");toolbar.className="camera-toolbar";
toolbar.style.cssText="display:flex;gap:8px;flex-wrap:wrap;align-items:center";
const clock=document.createElement("strong");clock.className="turn-clock";clock.textContent="Tempo: 30 s";
const pauseBtn=document.createElement("button");pauseBtn.type="button";
const restartBtn=document.createElement("button");restartBtn.type="button";restartBtn.textContent="Reiniciar";
for(const btn of [pauseBtn,restartBtn]){btn.style.cssText="background:#17253a;color:white;border:1px solid #567;border-radius:8px;padding:8px";}
function iconControl(btn,name,label){const paths={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="m8 5 12 7-12 7z"/>',restart:'<path d="M3 12a9 9 0 1 1 3 7M3 4v8h8"/>',exit:'<path d="M10 17l5-5-5-5m5 5H3m9-9h8v18h-8"/>'};btn.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';btn.setAttribute("aria-label",label);btn.title=label;btn.style.minWidth="44px";btn.style.minHeight="44px";}
function updatePauseIcon(){iconControl(pauseBtn,paused?"play":"pause",paused?"Retomar":"Pausar");}
iconControl(restartBtn,"restart","Reiniciar");iconControl(exitRoom,"exit","Voltar ao mapa");updatePauseIcon();
toolbar.append(clock,pauseBtn,restartBtn,exitRoom);room.prepend(toolbar);
pauseBtn.onclick=()=>{if(!game.battle?.active||busy)return;paused=!paused;game.battle.suspended=paused;game.battle.remaining=remaining;save();updatePauseIcon();render();};
restartBtn.onclick=()=>{if(!confirm("Reiniciar o combate?"))return;paused=false;updatePauseIcon();room.classList.add("pov-room");start(enemyForNext(game.battle?.enemy.region));};
setInterval(()=>{
 const active=Boolean(game.battle?.active);
 toolbar.hidden=!room.classList.contains("pov-room");
 pauseBtn.disabled=!active||busy;
 if(active&&locked&&turn&&!busy&&!paused){remaining=Math.max(0,remaining-1);if(remaining===0){game.battle.lastDamage=0;game.log.unshift("Tempo esgotado! O inimigo joga.");delayNextTurn(game.battle, "enemy");}}
 clock.textContent=game.battle?.nextTurnAt ? `Próximo turno: ${Math.ceil(Math.max(0, game.battle.nextTurnAt - Date.now()) / 1000)} s` : paused?"Pausado":busy?(turn?"Sua ação":"Turno inimigo"):"Tempo: "+remaining+" s";
},1000);
const loading = document.createElement("div");
loading.className="pov-loading";loading.hidden=true;loading.setAttribute("role","status");
loading.innerHTML='<h2>Entrando nas Ruínas do Crepúsculo</h2><p>Preparando o duelo...</p><progress max="100" value="0"></progress>';
document.body.append(loading);
let entering=false;
async function enterBattle(regionId) {
  if (entering || game.battle?.active) return;
  paused=false;updatePauseIcon();
  entering=true;loading.hidden=false;
  const progress=loading.querySelector("progress");
  progress.value=10;
  const enemy = enemyForNext(regionId);
  const region = regions.find(item => item.id === regionId);
  loading.querySelector("h2").textContent = region?.name || "Preparando o duelo";
  loading.style.backgroundImage = `linear-gradient(#080d1988,#080d19dd),url("${regionBackdrop(regionId)}")`;
  const images=["ruins",enemy.art||enemyArt[enemy.name]||"wolf",game.gear.weapon];
  const sources = [...images.map(id => `assets/arena/${id}.webp`), regionBackdrop(regionId)];
  const preload = Promise.all(sources.map(source => new Promise(resolve => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = source;
  })));
  const duration=550;
  const began=performance.now();
  const ticker=setInterval(()=>{progress.value=Math.min(98,10+88*(performance.now()-began)/duration);},80);
  const encounter = enemy.region === "ruins" ? loadCinematics() : loadDuelPerspectives(enemy);
  const assets = Promise.all([preload, encounter]);
  await Promise.all([
    new Promise(resolve => setTimeout(resolve, duration)),
    Promise.race([assets, new Promise(resolve => setTimeout(resolve, 3000))])
  ]);
  clearInterval(ticker);
  progress.value=100;
  room.classList.add("pov-room");
  try { start(enemy); } finally { loading.hidden = true; entering = false; }
}
if(game.battle?.suspended){paused=true;remaining=game.battle.remaining??30;updatePauseIcon();}
$("actionCards").addEventListener("click",event=>{
  const button=event.target.closest("[data-action]");
  if(button)act(button.dataset.action);
});
for (const [id, origin] of [["collectionGrid", "collection"], ["shopGrid", "shop"]]) {
  $(id).addEventListener("click", event => {
    const button = event.target.closest("[data-card]");
    if (!button) return;
    inspectedCard = cards.find(c => c.id === button.dataset.card);
    if (!inspectedCard) return;
    inspectionOrigin = origin;
    renderInspection(inspectedCard, origin === "shop", stats(), coinBalance());
    $("cardDialog").showModal();
  });
}
$("closeCardDialog").addEventListener("click", () => $("cardDialog").close());
$("cardDialog").addEventListener("click", event => {
  if (event.target === $("cardDialog")) $("cardDialog").close();
});
$("cardDialog").addEventListener("close", () => {
  if (!inspectedCard) return;
  const grid = inspectionOrigin === "shop" ? $("shopGrid") : $("collectionGrid");
  const previous = grid.querySelector(`[data-card="${inspectedCard.id}"]`);
  (previous || document.querySelector(`[data-tab="${inspectionOrigin}"]`))?.focus({preventScroll:true});
  inspectedCard = null;
  inspectionOrigin = null;
});
$("inspectAction").addEventListener("click", () => {
  const c = inspectedCard;
  if (!c) return;
  main = readMain();
  if (inspectionOrigin === "shop") {
    if (!canBuyCard(c, stats().level, coinBalance())) return;
    const previous = game;
    game = {
      ...game,
      shopBronzeSpent: (game.shopBronzeSpent || 0) + c.price,
      unlocked: [...game.unlocked, c.id],
      log: [`${c.name} adquirido por ${c.price} bronze.`, ...game.log],
    };
    try { save(); } catch {
      game = previous;
      $("inspectStatus").textContent = "Não foi possível salvar a compra neste dispositivo.";
      return;
    }
    $("shopStatus").textContent = `${c.name} adicionada à Coleção de Cartas.`;
    render();
  } else if (ownsCard(c) && c.type !== "spell") equip(c);
});
$("showOwnedCards").addEventListener("change", render);
for (const tab of ["collection", "shop"]) document.querySelector(`[data-tab="${tab}"]`).addEventListener("click", render);
window.addEventListener("player-progress-change", render);
window.addEventListener("storage", event => {
  if (event.key === MAIN) render();
  if (event.key === KEY && !busy) {
    game = load();
    turn = !game.battle?.pendingEnemyTurn && !game.battle?.nextTurnAt;
    render();
  }
});
const bestiaryTab=document.createElement("button");bestiaryTab.className="tab";bestiaryTab.dataset.tab="bestiary";bestiaryTab.textContent="Bestiário";document.querySelector('[data-tab="shop"]').after(bestiaryTab);const bestiary=document.createElement("section");bestiary.id="bestiary";bestiary.className="view";$("world").after(bestiary);bestiaryTab.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===bestiaryTab));document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x===bestiary));const cleared=game.clearedRegions||[];bestiary.innerHTML="<h2>Bestiário de Nocthar</h2>"+regions.map((r,i)=>`<article style="padding:14px;margin:10px 0;border:1px solid #65748a;border-radius:12px"><h3>${r.boss} · Nv. ${i+1}</h3><p>${r.name} · ${cleared.includes(r.id)?"Derrotado":"Não derrotado"}</p><p>Vida ${r.hp} · Ataque ${r.attack} · Defesa ${r.defense}</p><p>Ações: ${Object.values(enemyMoveNames[r.id]).join(" · ")}</p><p>Fraqueza: ${r.weakness} (+30% de dano com cartas compatíveis)</p></article>`).join("");};
const mapTab = document.querySelector('[data-tab="world"]');
const regionBackdrop = id => id ? `assets/world/${id}.webp` : "assets/arena/ruins.webp";
const landmarks = [
  [15, 74, "Ruínas"],
  [33, 54, "Floresta"],
  [57, 77, "Vilarejo"],
  [76, 63, "Vale"],
  [88, 36, "Cavernas"],
  [69, 14, "Montanhas"],
  [41, 27, "Reino"],
  [16, 15, "Abismo"],
];
const initialRegion = regions.findIndex(item => item.id === game.battle?.enemy.region);
let selectedLandmark = Math.max(0, initialRegion);
const worldPins = regions.map((region, index) => {
  const [x, y, name] = landmarks[index];
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "world-pin";
  pin.style.left = `${x}%`;
  pin.style.top = `${y}%`;
  const marker = document.createElement("span");
  marker.className = "world-pin-marker";
  marker.setAttribute("aria-hidden", "true");
  const caption = document.createElement("span");
  caption.className = "world-pin-label";
  caption.textContent = name;
  pin.append(marker, caption);
  pin.addEventListener("click", () => {
    selectedLandmark = index;
    renderWorld();
  });
  $("worldPins").append(pin);
  return pin;
});
function renderWorld() {
  const cleared = game.clearedRegions || [];
  const states = regions.map((region, index) => {
    if (cleared.includes(region.id)) return "Conquistada";
    return index === 0 || cleared.includes(regions[index - 1].id) ? "Disponível" : "Bloqueada";
  });
  worldPins.forEach((pin, index) => {
    pin.dataset.state = states[index];
    pin.setAttribute("aria-pressed", String(index === selectedLandmark));
    pin.setAttribute("aria-label", `${regions[index].name} · ${states[index]}`);
  });
  const region = regions[selectedLandmark];
  const state = states[selectedLandmark];
  const active = Boolean(game.battle?.active);
  $("worldRegionState").textContent = state;
  $("worldRegionName").textContent = region.name;
  $("worldRegionDetails").textContent = `${region.boss} · Rank ${difficulty({level:selectedLandmark+1}).rank} · ${reactionTimes[selectedLandmark]} ms · ${region.hp} PV · ATQ ${region.attack} · DEF ${region.defense}`;
  const enter = $("worldBattleBtn");
  enter.disabled = active || state === "Bloqueada";
  enter.textContent = state === "Bloqueada" ? `Derrote: ${regions[selectedLandmark - 1].boss}` : "Entrar em batalha";
  $("worldResumeBtn").hidden = !active;
  if (active) $("worldResumeBtn").textContent = `Retomar batalha contra ${game.battle.enemy.name}`;
}
mapTab.addEventListener("click", renderWorld);
$("worldBattleBtn").addEventListener("click", () => enterBattle(regions[selectedLandmark].id));
$("worldResumeBtn").addEventListener("click", () => {
  if (!game.battle?.active) return;
  room.classList.add("pov-room");
  render();
});
if (game.battle?.active && game.battle.enemy.hp <= 0) finish(true);
else if (game.battle?.active && game.battle.hp <= 0) finish(false);
else if (game.battle?.active && game.battle.nextTurnAt) resumeHandoff(game.battle);
else if (game.battle?.active && game.battle.pendingEnemyTurn) enemyTurn();
else render();
})();
