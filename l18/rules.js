// 复用 v3.1 长局页的双环、估值、守将与落点推演，按企划修正毒箭。
const TARGET_PRESTIGE = 2800;
    const DECK_MAX_LIMIT = 20;
    const CHAIN_MULTS = { 1: 1.0, 2: 1.3, 3: 1.6, 4: 2.0 };
    const OUTER_LAP_REWARDS = [380, 520, 680]; // 380 -> 520 -> 680!
    const INNER_LAP_REWARD = 220;
    const LEVEL_BASE_VAL = { 0: 0, 1: 150, 2: 320, 3: 640 }; // 赊账0级严格估值0!
    const LEVEL_BASE_TOLL = { 0: 25, 1: 80, 2: 180, 3: 380 };
    const UPGRADE_COSTS = { 0: 80, 1: 130, 2: 260 };
const ENEMY_ROTATIONS = {
      fort: {
        chieftainTrait: { name: "铁棒教头反击", selfArmor: 5, bonusDmg: 0, desc: "反击后自叠+5城防护甲" },
        moves: [
          { label: "①铁枪突刺 10", dmg: 10, armor: 0, heal: 0 },
          { label: "②城堞固守+8甲", dmg: 7, armor: 8, heal: 0 },
          { label: "③破军冲锋 15", dmg: 15, armor: 0, heal: 0 }
        ]
      },
      forest: {
        chieftainTrait: { name: "山林悍匪反击", selfArmor: 0, bonusDmg: 3, desc: "反击附带+3狂暴劈砍" },
        moves: [
          { label: "①朴刀猛劈 11", dmg: 11, armor: 0, heal: 0 },
          { label: "②呼哨聚匪+5血", dmg: 8, armor: 0, heal: 5 },
          { label: "③裂山重斩 14", dmg: 14, armor: 0, heal: 0 }
        ]
      },
      water: {
        chieftainTrait: { name: "水师毒箭反击", piercing: true, bonusDmg: 0, desc: "反击冷箭无视格挡" },
        moves: [
          { label: "①排弩齐射 9", dmg: 9, armor: 4, heal: 0 },
          { label: "②水寨障盾+7甲", dmg: 6, armor: 7, heal: 0 },
          { label: "③穿舟劲弩 13", dmg: 13, armor: 0, heal: 0 }
        ]
      },
      market: {
        chieftainTrait: { name: "恶霸敛财反击", stealSilver: 25, bonusDmg: 0, desc: "反击时勒索进攻方25两银子" },
        moves: [
          { label: "①恶奴围殴 9", dmg: 9, armor: 0, heal: 0 },
          { label: "②酒肉养伤+6血", dmg: 7, armor: 5, heal: 6 },
          { label: "③重锤砸击 13", dmg: 13, armor: 0, heal: 0 }
        ]
      }
    };
const BOARD_TEMPLATE = [
      { id: 0,  name: "聚义厅",   kind: "hub",    x: 195, y: 534, next: [1] },
      { id: 1,  name: "石碣村",   kind: "land",   terrain: "water",  x: 122, y: 526, next: [2] },
      { id: 2,  name: "快活林",   kind: "land",   terrain: "market", x: 58,  y: 492, next: [3] },
      { id: 3,  name: "景阳冈",   kind: "land",   terrain: "forest", x: 36,  y: 432, next: [4] },
      { id: 4,  name: "青州城",   kind: "land",   terrain: "fort",   x: 36,  y: 368, next: [5] },
      { id: 5,  name: "分水岭",   kind: "fork",   x: 38,  y: 304, next: [6, 20] },
      { id: 6,  name: "独龙冈",   kind: "land",   terrain: "fort",   x: 36,  y: 224, next: [7] },
      { id: 7,  name: "芦花荡",   kind: "land",   terrain: "water",  x: 44,  y: 146, next: [8] },
      { id: 8,  name: "祝家庄",   kind: "land",   terrain: "fort",   x: 80,  y: 78,  next: [9] },
      { id: 9,  name: "金沙滩关", kind: "gate2",  x: 148, y: 42,  next: [10] },
      { id: 10, name: "演武校场", kind: "drill",  x: 242, y: 42,  next: [11] },
      { id: 11, name: "桃花山",   kind: "land",   terrain: "forest", x: 310, y: 78,  next: [12] },
      { id: 12, name: "曾头市",   kind: "land",   terrain: "fort",   x: 346, y: 146, next: [13] },
      { id: 13, name: "山北脆面", kind: "noodle", x: 354, y: 224, next: [14] },
      { id: 14, name: "朱贵水亭", kind: "gate1",  x: 352, y: 304, next: [15] },
      { id: 15, name: "江州城",   kind: "land",   terrain: "market", x: 354, y: 362, next: [16] },
      { id: 16, name: "二龙山",   kind: "land",   terrain: "forest", x: 354, y: 420, next: [17] },
      { id: 17, name: "野猪林",   kind: "land",   terrain: "forest", x: 342, y: 476, next: [18] },
      { id: 18, name: "浔阳楼",   kind: "land",   terrain: "market", x: 294, y: 514, next: [19] },
      { id: 19, name: "蓼儿洼",   kind: "land",   terrain: "water",  x: 245, y: 530, next: [0] },
      { id: 20, name: "半山脆面", kind: "noodle", x: 142, y: 304, next: [21] },
      { id: 21, name: "鸭嘴滩",   kind: "land",   terrain: "water",  x: 248, y: 304, next: [14] }
    ];
function getChainCount(owner, terrain, game=state) {
      if (!owner || !terrain) return 0;
      return game.nodes.filter((n) => n.kind === "land" && n.owner === owner && n.level >= 1 && n.terrain === terrain).length;
    }
    function getChainMultiplier(owner, terrain, game=state) {
      const cnt = getChainCount(owner, terrain, game);
      if (cnt <= 1) return 1.0;
      if (cnt === 2) return 1.3;
      if (cnt === 3) return 1.6;
      return 2.0;
    }
    function getTileValuation(node, game=state) {
      if (node.kind !== "land" || !node.owner || node.level <= 0) return 0;
      let base = LEVEL_BASE_VAL[node.level] || 0;
      if (node.terrain === "fort") base = Math.round(base * 1.25);
      return Math.round(base * getChainMultiplier(node.owner, node.terrain, game));
    }
    function getTileToll(node) {
      if (node.kind !== "land" || !node.owner) return 0;
      if (node.level === 0) return LEVEL_BASE_TOLL[0];
      let base = LEVEL_BASE_TOLL[node.level] || 80;
      if (node.terrain === "fort") base = Math.round(base * 1.2);
      return Math.round(base * getChainMultiplier(node.owner, node.terrain));
    }
    function computeTotalPrestige(who, game=state) {
      const cash = who === "player" ? game.player.silver : game.enemy.silver;
      const landSum = game.nodes
        .filter((n) => n.kind === "land" && n.owner === who)
        .reduce((acc, n) => acc + getTileValuation(n, game), 0);
      return { cash, landSum, total: cash + landSum };
    }
function calcGarrisonStatsV31(heroId, terrain, level) {
      if (level <= 0) {
        return {
          maxHp: 18, startArmor: 0, name: "草旗哨兵",
          moves: ENEMY_ROTATIONS[terrain || "forest"].moves,
          chieftainTrait: { name: "草哨反击", bonusDmg: 0, desc: "普通哨兵反击" }
        };
      }
      const h = DB[heroId];
      const rot = ENEMY_ROTATIONS[terrain || "forest"];
      const isHome = h && h.homeTerrains && h.homeTerrains.includes(terrain);
      let maxHp = (h ? h.garrisonHp : 36) + (level === 2 ? 12 : (level === 3 ? 26 : 0));
      let startArmor = level === 2 ? 6 : (level === 3 ? 12 : 0);
      if (isHome) {
        if (terrain === "forest" || terrain === "fort") maxHp += 8;
        if (terrain === "market") maxHp += 6;
        if (terrain === "water") startArmor += 6;
      }
      return {
        maxHp,
        startArmor,
        name: h ? h.name : "禁军统领",
        moves: rot.moves,
        chieftainTrait: h && h.chieftainSkill ? h.chieftainSkill : rot.chieftainTrait
      };
    }

    function seedEnemyGarrison(tileId, lv, guardName) {
      const n = state.nodes[tileId];
      const rot = ENEMY_ROTATIONS[n.terrain || "fort"];
      n.owner = "enemy";
      n.level = lv;
      n.garrisonId = "gaoqiu_guard";
      n.garrisonName = guardName;
      // Only newly posted official troops on the northern pass get the outer-route bonus.
      // Store the adjusted moves on the node, so a resumed fight keeps its original preview.
      const reinforced = RULES.northForts.includes(tileId);
      n.maxHp = 36 + (lv - 1) * 14 + (n.terrain === "fort" ? 4 : 0)
        + (reinforced ? RULES.northHp : 0);
      n.hp = n.maxHp;
      n.armor = lv === 2 ? 6 : (lv === 3 ? 12 : 0);
      n.moves = reinforced ? rot.moves.map(m => ({
        ...m, dmg: m.dmg + RULES.northAttack,
        label: m.label.replace(/ \d+$/, ' ' + (m.dmg + RULES.northAttack))
      })) : rot.moves;
      n.chieftainTrait = rot.chieftainTrait;
    }
function simulatePath(startId, steps, preferInner) {
      let cur = startId;
      const path = [];
      for (let i = 0; i < steps; i++) {
        const nd = state.nodes[cur];
        cur = nd.next.length > 1 ? (preferInner ? 20 : 6) : nd.next[0];
        path.push(cur);
      }
      return { endId: cur, path };
    }

const RULES = {
  cash:520, enemyCash:420, seed:[[6,1],[8,2],[21,1]], baseBuild:85, enemyReserve:70,
  gates:[900,1800], commission:[15,25], shop:40, song:60, initialHorse:1,
  lapHeal:[12,20], eastHeal:8, northHorse:1, outerHorse:1, defeatHeal:0.45,
  defenseHp:44, defenseArmor:6, autoDamage:40, autoAttrition:12,
  northForts:[6,8,12], northHp:36, northAttack:12,
  foodRate:.08, foodMin:20, raidRate:.30, minFee:15, refillUnlock:1, redrawUnlock:2
};
const T = {forest:'林',market:'坊',fort:'关',water:'水'};
