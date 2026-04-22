const PLAYER_META = {
  thailand: {
    id: "thailand",
    name: "Thailand",
    colorName: "Red",
    colorClass: "red",
    capital: "bangkok",
  },
  cambodia: {
    id: "cambodia",
    name: "Cambodia",
    colorName: "Blue",
    colorClass: "blue",
    capital: "phnom_penh",
  },
};

const TURN_ORDER = ["thailand", "cambodia"];
const TEMPLE_IDS = ["A", "B", "C"];
const SPACE_META = {
  bangkok: {
    id: "bangkok",
    label: "Bangkok",
    type: "capital",
    neighbors: ["A"],
  },
  A: {
    id: "A",
    label: "Temple A",
    type: "temple",
    neighbors: ["bangkok", "B"],
  },
  B: {
    id: "B",
    label: "Temple B",
    type: "temple",
    neighbors: ["A", "C"],
  },
  C: {
    id: "C",
    label: "Temple C",
    type: "temple",
    neighbors: ["B", "phnom_penh"],
  },
  phnom_penh: {
    id: "phnom_penh",
    label: "Phnom Penh",
    type: "capital",
    neighbors: ["C"],
  },
};

const CARD_LIBRARY = {
  asean: {
    id: "asean",
    name: "ASEAN Mediation",
    text: "Freeze the opponent's Deployment action on their next turn.",
    copies: 2,
    costLabel: "Free",
  },
  closure: {
    id: "closure",
    name: "Border Closure",
    text: "Opponent loses 2 Power.",
    copies: 2,
    costLabel: "Free",
  },
  claim: {
    id: "claim",
    name: "Historical Claim",
    text: "Gain +1 on your next combat roll.",
    copies: 2,
    costLabel: "Free",
  },
  appeal: {
    id: "appeal",
    name: "UN Appeal",
    text: "Spend 3 Power to remove 1 enemy infantry from a temple adjacent to one you control.",
    copies: 2,
    costLabel: "3 Power",
  },
  media: {
    id: "media",
    name: "Media Victory",
    text: "Gain 2 Power immediately.",
    copies: 2,
    costLabel: "Free",
  },
  sabotage: {
    id: "sabotage",
    name: "Sabotage",
    text: "Opponent loses 2 Supply.",
    copies: 2,
    costLabel: "Free",
  },
};

const MAX_RESOURCE = 10;
const MAX_ROUNDS = 10;

let state = createInitialState();

const app = document.getElementById("app");
const newGameButton = document.getElementById("new-game-button");

newGameButton.addEventListener("click", () => {
  state = createInitialState();
  render();
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) {
    return;
  }

  const { action } = button.dataset;

  if (action === "begin-turn") {
    beginTurn();
    return;
  }

  if (action === "new-game") {
    state = createInitialState();
    render();
    return;
  }

  if (state.gameOver || state.interstitial) {
    return;
  }

  switch (action) {
    case "deploy":
      deployUnit(button.dataset.from, button.dataset.to);
      break;
    case "claim":
      claimTemple(button.dataset.temple);
      break;
    case "attack":
      declareAttack(button.dataset.temple);
      break;
    case "engage":
      resolveEngage(button.dataset.temple);
      break;
    case "retreat":
      resolveRetreat(button.dataset.temple, button.dataset.destination);
      break;
    case "repair":
      repairUnit();
      break;
    case "play-card":
      playCard(button.dataset.card);
      break;
    case "target-card":
      resolveTargetCard(button.dataset.card, button.dataset.temple);
      break;
    case "force-pass":
      forcePass();
      break;
    default:
      break;
  }
});

render();

function createInitialState() {
  const turnOrder = Math.random() < 0.5 ? TURN_ORDER.slice() : TURN_ORDER.slice().reverse();
  const deck = shuffleDeck(buildDeck());
  const nextDeck = deck.slice();

  const initial = {
    round: 1,
    maxRounds: MAX_ROUNDS,
    turnOrder,
    currentPlayer: turnOrder[0],
    interstitial: true,
    gameOver: false,
    winner: null,
    victoryReason: "",
    log: [],
    deck: nextDeck,
    discard: [],
    pending: null,
    players: {
      thailand: createPlayer("thailand"),
      cambodia: createPlayer("cambodia"),
    },
    spaces: createSpaces(),
  };

  drawCard(initial, "thailand", 1);
  drawCard(initial, "cambodia", 1);

  addLog(
    initial,
    `New conflict begins. ${PLAYER_META[initial.currentPlayer].name} takes the first turn in Round 1.`
  );

  return initial;
}

function createPlayer(id) {
  return {
    id,
    power: 5,
    supply: 5,
    damaged: 0,
    hand: [],
    cannotAttackTurns: 0,
    frozenDeploymentTurns: 0,
    historicalClaimReady: false,
    diplomaticArmed: false,
  };
}

function createSpaces() {
  return {
    bangkok: {
      ...SPACE_META.bangkok,
      claim: null,
      units: { thailand: 3, cambodia: 0 },
    },
    A: {
      ...SPACE_META.A,
      claim: null,
      units: { thailand: 0, cambodia: 0 },
    },
    B: {
      ...SPACE_META.B,
      claim: null,
      units: { thailand: 0, cambodia: 0 },
    },
    C: {
      ...SPACE_META.C,
      claim: null,
      units: { thailand: 0, cambodia: 0 },
    },
    phnom_penh: {
      ...SPACE_META.phnom_penh,
      claim: null,
      units: { thailand: 0, cambodia: 3 },
    },
  };
}

function buildDeck() {
  const cards = [];
  Object.values(CARD_LIBRARY).forEach((card) => {
    for (let count = 0; count < card.copies; count += 1) {
      cards.push(card.id);
    }
  });
  return cards;
}

function shuffleDeck(cards) {
  const deck = cards.slice();
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function drawCard(targetState, playerId, amount) {
  for (let i = 0; i < amount; i += 1) {
    if (targetState.deck.length === 0 && targetState.discard.length > 0) {
      targetState.deck = shuffleDeck(targetState.discard);
      targetState.discard = [];
      addLog(targetState, "The discard pile is reshuffled into the deck.");
    }

    if (targetState.deck.length === 0) {
      return;
    }

    targetState.players[playerId].hand.push(targetState.deck.pop());
  }
}

function addLog(targetState, message) {
  targetState.log.unshift(message);
  targetState.log = targetState.log.slice(0, 40);
}

function render() {
  app.innerHTML = `
    <section class="stack">
      <div class="top-grid fade-up">
        ${renderPlayerCard("thailand")}
        ${renderPlayerCard("cambodia")}
      </div>
      ${renderBoard()}
    </section>
    <aside class="stack fade-up">
      ${renderActionPanel()}
      ${renderLogPanel()}
      ${renderRulesPanel()}
    </aside>
  `;
}

function renderPlayerCard(playerId) {
  const player = state.players[playerId];
  const meta = PLAYER_META[playerId];
  const statuses = getPlayerStatuses(playerId);
  const isActive = !state.gameOver && state.currentPlayer === playerId && !state.interstitial;

  return `
    <section class="panel player-card ${playerId} ${isActive ? "active" : ""}">
      <div class="panel-inner">
        <div class="player-header">
          <div>
            <p class="eyebrow">Faction</p>
            <h2 class="player-title">${meta.name}</h2>
          </div>
          <span class="faction-chip ${meta.colorClass}">
            ${meta.colorName}
          </span>
        </div>
        <div class="resource-grid">
          <div class="resource-pill">
            <span>Power</span>
            <strong>${player.power}</strong>
          </div>
          <div class="resource-pill">
            <span>Supply</span>
            <strong>${player.supply}</strong>
          </div>
          <div class="resource-pill">
            <span>Claimed</span>
            <strong>${getClaimCount(playerId)}</strong>
          </div>
          <div class="resource-pill">
            <span>Damaged</span>
            <strong>${player.damaged}</strong>
          </div>
        </div>
        <div class="status-list">
          <span class="status-tag">Hand ${player.hand.length}</span>
          <span class="status-tag">Capital ${state.spaces[meta.capital].units[playerId]} Infantry</span>
          ${
            statuses.length
              ? statuses.map((status) => `<span class="status-tag">${status}</span>`).join("")
              : `<span class="status-tag">No Active Effects</span>`
          }
        </div>
      </div>
    </section>
  `;
}

function renderBoard() {
  return `
    <section class="panel board-panel fade-up">
      <div class="panel-inner">
        <div class="board-topline">
          <div>
            <h2 class="section-title">Border Road</h2>
            <p class="board-copy">
              Track the temple front, claims, and contested spaces. Claims are removed the moment both sides share a temple.
            </p>
          </div>
          <div class="turn-chip">
            <span>Round</span>
            <strong>${state.round} / ${state.maxRounds}</strong>
            <span style="margin-top: 8px;">Current</span>
            <strong>${PLAYER_META[state.currentPlayer].name}</strong>
          </div>
        </div>
        <div class="board-track">
          ${renderSpace("bangkok")}
          ${renderSpace("A")}
          ${renderSpace("B")}
          ${renderSpace("C")}
          ${renderSpace("phnom_penh")}
        </div>
      </div>
    </section>
  `;
}

function renderSpace(spaceId) {
  const space = state.spaces[spaceId];
  const templeState = getTempleState(spaceId);
  const claimClass =
    space.type === "temple" && space.claim
      ? `claim-${PLAYER_META[space.claim].colorClass}`
      : "";
  const contestedClass = templeState === "Contested" ? "contested" : "";
  const kindLabel = space.type === "capital" ? "Capital" : "Temple";
  const claimBadge = renderClaimBadge(space);

  return `
    <article class="space-card ${space.type} ${claimClass} ${contestedClass}">
      <div>
        <div class="space-label-row">
          <div>
            <h3 class="space-label">${space.label}</h3>
            <div class="space-kind">${kindLabel}</div>
          </div>
          ${claimBadge}
        </div>
        ${
          space.type === "temple"
            ? `<div class="state-chip">${templeState}</div>`
            : `<div class="state-chip">Secure Rear Area</div>`
        }
      </div>
      <div class="unit-columns">
        <div class="unit-column red">
          <h4>Thailand</h4>
          <div class="infantry-row">${renderUnitDots(space.units.thailand, "red")}</div>
        </div>
        <div class="unit-column blue">
          <h4>Cambodia</h4>
          <div class="infantry-row">${renderUnitDots(space.units.cambodia, "blue")}</div>
        </div>
      </div>
    </article>
  `;
}

function renderClaimBadge(space) {
  if (space.type !== "temple") {
    return `<span class="claim-badge neutral">Capital</span>`;
  }

  if (!space.claim) {
    return `<span class="claim-badge neutral">No Flag</span>`;
  }

  const meta = PLAYER_META[space.claim];
  return `<span class="claim-badge ${meta.colorClass}">${meta.name} Flag</span>`;
}

function renderUnitDots(count, colorClass) {
  if (count === 0) {
    return `<span class="infantry-dot empty">0 Infantry</span>`;
  }

  return Array.from({ length: count }, () => `<span class="infantry-dot ${colorClass}"></span>`).join("");
}

function renderActionPanel() {
  if (state.gameOver) {
    return `
      <section class="panel action-panel">
        <div class="panel-inner">
          <div class="winner-panel">
            <p class="eyebrow">Conflict Resolved</p>
            <h2>${
              state.winner ? `${PLAYER_META[state.winner].name} Wins` : "Ceasefire Draw"
            }</h2>
            <p>${state.victoryReason}</p>
            <button class="big-action" type="button" data-action="new-game">
              Start Another Match
            </button>
          </div>
        </div>
      </section>
    `;
  }

  if (state.interstitial) {
    const playerName = PLAYER_META[state.currentPlayer].name;
    return `
      <section class="panel action-panel">
        <div class="panel-inner">
          <div class="interstitial">
            <p class="eyebrow">Turn Handoff</p>
            <h3>${playerName}'s Turn</h3>
            <p>
              Pass the screen to ${playerName}. Hidden information stays concealed until the turn begins, then the Resource Phase resolves automatically.
            </p>
            <button class="big-action" type="button" data-action="begin-turn">
              Begin ${playerName}'s Turn
            </button>
          </div>
        </div>
      </section>
    `;
  }

  const currentMeta = PLAYER_META[state.currentPlayer];
  const pendingMarkup = renderPendingPanel();
  if (pendingMarkup) {
    return `
      <section class="panel action-panel">
        <div class="panel-inner">
          ${pendingMarkup}
        </div>
      </section>
    `;
  }

  return `
    <section class="panel action-panel">
      <div class="panel-inner">
        <div>
          <p class="eyebrow">Action Phase</p>
          <h3>${currentMeta.name} must choose 1 action</h3>
          <p>
            Costs are paid immediately. Once an action resolves, the turn ends and victory is checked.
          </p>
        </div>
        <div class="action-grid">
          ${renderDeploymentGroup()}
          ${renderClaimGroup()}
          ${renderAttackGroup()}
          ${renderRepairGroup()}
          ${renderChanceGroup()}
          ${renderForcedPassGroup()}
        </div>
      </div>
    </section>
  `;
}

function renderPendingPanel() {
  if (!state.pending) {
    return "";
  }

  if (state.pending.type === "defenderDecision") {
    const temple = state.spaces[state.pending.templeId];
    const defenderMeta = PLAYER_META[state.pending.defender];
    const retreatButtons = state.pending.retreatOptions.length
      ? state.pending.retreatOptions
          .map(
            (destination) => `
              <button
                class="action-button blue"
                type="button"
                data-action="retreat"
                data-temple="${state.pending.templeId}"
                data-destination="${destination}"
              >
                Retreat to ${state.spaces[destination].label} (-1 Power)
              </button>
            `
          )
          .join("")
      : `<button class="action-button blue" type="button" disabled>No legal retreat</button>`;

    return `
      <div class="pending-card">
        <p class="eyebrow">Attack Resolution</p>
        <h3>${defenderMeta.name} chooses at ${temple.label}</h3>
        <p>
          Engaging rolls combat. Retreating saves the unit, costs 1 Power, and falls back to a friendly space or capital.
        </p>
        <div class="button-list">
          <button
            class="action-button red"
            type="button"
            data-action="engage"
            data-temple="${state.pending.templeId}"
          >
            Engage
          </button>
          ${retreatButtons}
        </div>
      </div>
    `;
  }

  if (state.pending.type === "cardTarget") {
    return `
      <div class="pending-card">
        <p class="eyebrow">Card Target</p>
        <h3>Select a temple for ${CARD_LIBRARY[state.pending.cardId].name}</h3>
        <p>
          Choose one eligible enemy temple adjacent to a temple you control.
        </p>
        <div class="button-list">
          ${state.pending.targets
            .map(
              (templeId) => `
                <button
                  class="action-button gold"
                  type="button"
                  data-action="target-card"
                  data-card="${state.pending.cardId}"
                  data-temple="${templeId}"
                >
                  ${state.spaces[templeId].label}
                </button>
              `
            )
            .join("")}
        </div>
      </div>
    `;
  }

  return "";
}

function renderDeploymentGroup() {
  const current = state.currentPlayer;
  const currentPlayer = state.players[current];
  const options = getDeploymentOptions(current);
  const frozen = currentPlayer.frozenDeploymentTurns > 0;

  return `
    <div class="action-group">
      <h3>Deployment</h3>
      <p>Move 1 infantry along the road for 1 Supply.</p>
      <div class="button-list">
        ${
          frozen
            ? `<button class="action-button" type="button" disabled>Deployment Frozen by ASEAN Mediation</button>`
            : options.length
              ? options
                  .map(
                    (option) => `
                      <button
                        class="action-button"
                        type="button"
                        data-action="deploy"
                        data-from="${option.from}"
                        data-to="${option.to}"
                        ${currentPlayer.supply < 1 ? "disabled" : ""}
                      >
                        ${state.spaces[option.from].label} to ${state.spaces[option.to].label} (1 Supply)
                      </button>
                    `
                  )
                  .join("")
              : `<button class="action-button" type="button" disabled>No legal deployments</button>`
        }
      </div>
    </div>
  `;
}

function renderClaimGroup() {
  const current = state.currentPlayer;
  const options = getClaimOptions(current);

  return `
    <div class="action-group">
      <h3>Claim Temple</h3>
      <p>Plant a flag in an uncontested temple you occupy for 1 Power.</p>
      <div class="button-list">
        ${
          options.length
            ? options
                .map(
                  (templeId) => `
                    <button
                      class="action-button gold"
                      type="button"
                      data-action="claim"
                      data-temple="${templeId}"
                      ${state.players[current].power < 1 ? "disabled" : ""}
                    >
                      Claim ${state.spaces[templeId].label} (1 Power)
                    </button>
                  `
                )
                .join("")
            : `<button class="action-button" type="button" disabled>No claimable temples</button>`
        }
      </div>
    </div>
  `;
}

function renderAttackGroup() {
  const current = state.currentPlayer;
  const options = getAttackOptions(current);
  const blocked = state.players[current].cannotAttackTurns > 0;

  return `
    <div class="action-group">
      <h3>Attack</h3>
      <p>Attack one enemy infantry in a contested temple for 1 Power.</p>
      <div class="button-list">
        ${
          blocked
            ? `<button class="action-button" type="button" disabled>UN Intervention blocks attacks this turn</button>`
            : options.length
              ? options
                  .map(
                    (templeId) => `
                      <button
                        class="action-button red"
                        type="button"
                        data-action="attack"
                        data-temple="${templeId}"
                        ${state.players[current].power < 1 ? "disabled" : ""}
                      >
                        Attack at ${state.spaces[templeId].label} (1 Power)
                      </button>
                    `
                  )
                  .join("")
              : `<button class="action-button" type="button" disabled>No contested temple to attack</button>`
        }
      </div>
    </div>
  `;
}

function renderRepairGroup() {
  const current = state.currentPlayer;
  const player = state.players[current];
  const disabled = player.damaged < 1 || player.power < 1 || player.supply < 1;

  return `
    <div class="action-group">
      <h3>Repair</h3>
      <p>Return 1 damaged infantry to your capital for 1 Power and 1 Supply.</p>
      <div class="button-list">
        <button
          class="action-button primary"
          type="button"
          data-action="repair"
          ${disabled ? "disabled" : ""}
        >
          ${
            player.damaged > 0
              ? "Repair 1 Infantry (1 Power, 1 Supply)"
              : "No damaged infantry to repair"
          }
        </button>
      </div>
    </div>
  `;
}

function renderChanceGroup() {
  const current = state.currentPlayer;
  const hand = state.players[current].hand;

  return `
    <div class="action-group">
      <h3>Chance</h3>
      <p>Play 1 card, resolve its effect, then draw a replacement card.</p>
      ${
        hand.length
          ? `<div class="card-list">
              ${hand
                .map((cardId, index) => {
                  const card = CARD_LIBRARY[cardId];
                  const playable = canPlayCard(current, cardId);
                  return `
                    <button
                      class="card-button"
                      type="button"
                      data-action="play-card"
                      data-card="${cardId}"
                      data-index="${index}"
                      ${playable.allowed ? "" : "disabled"}
                    >
                      <div>
                        <strong>${card.name}</strong>
                        <span>${playable.allowed ? card.text : playable.reason}</span>
                      </div>
                      <span class="card-cost">${card.costLabel}</span>
                    </button>
                  `;
                })
                .join("")}
            </div>`
          : `<p class="empty-note">No cards in hand.</p>`
      }
    </div>
  `;
}

function renderForcedPassGroup() {
  if (hasAnyLegalAction(state.currentPlayer)) {
    return "";
  }

  return `
    <div class="action-group">
      <h3>Forced Pass</h3>
      <p>No legal paid action is available, so the turn can end without effect.</p>
      <div class="button-list">
        <button class="action-button primary" type="button" data-action="force-pass">
          End Turn
        </button>
      </div>
    </div>
  `;
}

function renderLogPanel() {
  return `
    <section class="panel log-panel">
      <div class="panel-inner">
        <div>
          <p class="eyebrow">Event Log</p>
          <h3>Latest Escalation</h3>
        </div>
        <div class="log-list">
          ${state.log.map((entry) => `<div class="log-entry">${entry}</div>`).join("")}
        </div>
      </div>
    </section>
  `;
}

function renderRulesPanel() {
  return `
    <section class="panel rules-panel">
      <div class="panel-inner">
        <div>
          <p class="eyebrow">Quick Reference</p>
          <h3>Win Conditions</h3>
        </div>
        <div class="rules-list">
          <div class="rules-note">
            <strong>Diplomatic Victory</strong>
            Hold claims on 2 temples through the end of your opponent's next turn.
          </div>
          <div class="rules-note">
            <strong>Resource Victory</strong>
            The moment an opponent hits 0 Power or 0 Supply, the game ends.
          </div>
          <div class="rules-note">
            <strong>Military Victory</strong>
            Occupy all 3 temples with no enemy infantry present.
          </div>
          <div class="rules-note">
            <strong>Round 10 Ceasefire</strong>
            More claimed temples wins, then Power, then Supply, then draw.
          </div>
        </div>
      </div>
    </section>
  `;
}

function beginTurn() {
  if (state.gameOver || !state.interstitial) {
    return;
  }

  const current = state.currentPlayer;
  state.interstitial = false;
  state.pending = null;

  const claimCount = getClaimCount(current);
  if (claimCount > 0) {
    changeResource(current, "power", claimCount);
    addLog(
      state,
      `${PLAYER_META[current].name} gains ${claimCount} Power from claimed temples.`
    );
  } else {
    changeResource(current, "supply", 1);
    addLog(state, `${PLAYER_META[current].name} claims no temples and gains 1 Supply.`);
  }

  if (state.players[current].cannotAttackTurns > 0) {
    addLog(state, `${PLAYER_META[current].name} is under UN Intervention and cannot attack this turn.`);
  }

  if (state.players[current].frozenDeploymentTurns > 0) {
    addLog(state, `${PLAYER_META[current].name}'s Deployment action is frozen by ASEAN Mediation.`);
  }

  render();
}

function deployUnit(fromId, toId) {
  const current = state.currentPlayer;
  const player = state.players[current];

  if (player.frozenDeploymentTurns > 0 || player.supply < 1) {
    return;
  }

  const legalMove = getDeploymentOptions(current).find(
    (option) => option.from === fromId && option.to === toId
  );

  if (!legalMove) {
    return;
  }

  changeResource(current, "supply", -1);
  if (checkImmediateVictories()) {
    render();
    return;
  }

  state.spaces[fromId].units[current] -= 1;
  state.spaces[toId].units[current] += 1;

  if (state.spaces[toId].type === "temple" && state.spaces[toId].claim && state.spaces[toId].claim !== current) {
    state.spaces[toId].claim = null;
    addLog(state, `${state.spaces[toId].label}'s enemy claim is removed as troops enter the temple.`);
  }

  if (isContestedTemple(toId)) {
    state.spaces[toId].claim = null;
  }

  addLog(
    state,
    `${PLAYER_META[current].name} deploys 1 infantry from ${state.spaces[fromId].label} to ${state.spaces[toId].label}.`
  );

  finishAction();
}

function claimTemple(templeId) {
  const current = state.currentPlayer;

  if (!getClaimOptions(current).includes(templeId) || state.players[current].power < 1) {
    return;
  }

  changeResource(current, "power", -1);
  if (checkImmediateVictories()) {
    render();
    return;
  }

  state.spaces[templeId].claim = current;
  addLog(state, `${PLAYER_META[current].name} plants a flag at ${state.spaces[templeId].label}.`);

  finishAction();
}

function declareAttack(templeId) {
  const current = state.currentPlayer;
  const defender = getOpponent(current);

  if (
    state.players[current].cannotAttackTurns > 0 ||
    state.players[current].power < 1 ||
    !getAttackOptions(current).includes(templeId)
  ) {
    return;
  }

  changeResource(current, "power", -1);
  if (checkImmediateVictories()) {
    render();
    return;
  }

  state.pending = {
    type: "defenderDecision",
    templeId,
    attacker: current,
    defender,
    retreatOptions: getRetreatOptions(defender, templeId),
  };

  addLog(state, `${PLAYER_META[current].name} declares an attack at ${state.spaces[templeId].label}.`);
  render();
}

function resolveEngage(templeId) {
  if (!state.pending || state.pending.type !== "defenderDecision" || state.pending.templeId !== templeId) {
    return;
  }

  const attacker = state.pending.attacker;
  const defender = state.pending.defender;
  const temple = state.spaces[templeId];

  let winner = null;
  let loser = null;
  let rollSummary = "";

  while (!winner) {
    const attackerBonus = state.players[attacker].historicalClaimReady ? 1 : 0;
    const defenderBonus = state.players[defender].historicalClaimReady ? 1 : 0;
    const attackerBase = rollDie();
    const defenderBase = rollDie();
    const attackerTotal = attackerBase + attackerBonus;
    const defenderTotal = defenderBase + defenderBonus;

    rollSummary = `${PLAYER_META[attacker].name} rolls ${attackerBase}${attackerBonus ? " +1" : ""} = ${attackerTotal}; ${PLAYER_META[defender].name} rolls ${defenderBase}${defenderBonus ? " +1" : ""} = ${defenderTotal}.`;

    state.players[attacker].historicalClaimReady = false;
    state.players[defender].historicalClaimReady = false;

    if (attackerTotal > defenderTotal) {
      winner = attacker;
      loser = defender;
    } else if (defenderTotal > attackerTotal) {
      winner = defender;
      loser = attacker;
    } else if (state.players[attacker].power > state.players[defender].power) {
      winner = attacker;
      loser = defender;
      rollSummary += ` Tie on dice, but ${PLAYER_META[attacker].name} wins the tie with higher Power.`;
    } else if (state.players[defender].power > state.players[attacker].power) {
      winner = defender;
      loser = attacker;
      rollSummary += ` Tie on dice, but ${PLAYER_META[defender].name} wins the tie with higher Power.`;
    } else {
      rollSummary += " Total tie. Combat rerolls.";
      addLog(state, rollSummary);
    }
  }

  temple.units[loser] -= 1;
  state.players[loser].damaged += 1;
  state.players[winner].cannotAttackTurns = 1;
  temple.claim = null;

  addLog(
    state,
    `${rollSummary} ${PLAYER_META[winner].name} wins the clash and damages 1 ${PLAYER_META[loser].name} infantry.`
  );

  if (isTempleControlledBy(templeId, winner)) {
    autoClaimTemple(winner, templeId);
  }

  state.pending = null;
  finishAction();
}

function resolveRetreat(templeId, destinationId) {
  if (!state.pending || state.pending.type !== "defenderDecision" || state.pending.templeId !== templeId) {
    return;
  }

  if (!state.pending.retreatOptions.includes(destinationId)) {
    return;
  }

  const defender = state.pending.defender;
  const attacker = state.pending.attacker;
  const temple = state.spaces[templeId];

  temple.units[defender] -= 1;
  state.spaces[destinationId].units[defender] += 1;
  changeResource(defender, "power", -1);

  addLog(
    state,
    `${PLAYER_META[defender].name} retreats from ${temple.label} to ${state.spaces[destinationId].label} and loses 1 Power.`
  );

  if (isTempleControlledBy(templeId, attacker)) {
    autoClaimTemple(attacker, templeId);
  }

  state.pending = null;
  finishAction();
}

function repairUnit() {
  const current = state.currentPlayer;
  const player = state.players[current];
  const capitalId = PLAYER_META[current].capital;

  if (player.damaged < 1 || player.power < 1 || player.supply < 1) {
    return;
  }

  changeResource(current, "power", -1);
  changeResource(current, "supply", -1);
  if (checkImmediateVictories()) {
    render();
    return;
  }

  player.damaged -= 1;
  state.spaces[capitalId].units[current] += 1;
  addLog(state, `${PLAYER_META[current].name} repairs 1 infantry and returns it to ${state.spaces[capitalId].label}.`);

  finishAction();
}

function playCard(cardId) {
  const current = state.currentPlayer;
  const hand = state.players[current].hand;
  const playable = canPlayCard(current, cardId);

  if (!hand.includes(cardId) || !playable.allowed) {
    return;
  }

  if (cardId === "appeal") {
    state.pending = {
      type: "cardTarget",
      cardId,
      targets: getUNAppealTargets(current),
    };
    render();
    return;
  }

  resolveCard(cardId);
}

function resolveTargetCard(cardId, templeId) {
  if (!state.pending || state.pending.type !== "cardTarget" || state.pending.cardId !== cardId) {
    return;
  }

  if (!state.pending.targets.includes(templeId)) {
    return;
  }

  resolveCard(cardId, templeId);
}

function resolveCard(cardId, targetTempleId) {
  const current = state.currentPlayer;
  const opponent = getOpponent(current);
  const card = CARD_LIBRARY[cardId];
  const playerHand = state.players[current].hand;
  const handIndex = playerHand.indexOf(cardId);

  if (handIndex === -1) {
    return;
  }

  playerHand.splice(handIndex, 1);
  state.discard.push(cardId);

  switch (cardId) {
    case "asean":
      state.players[opponent].frozenDeploymentTurns = 1;
      addLog(state, `${PLAYER_META[current].name} plays ${card.name}. ${PLAYER_META[opponent].name} cannot deploy on their next turn.`);
      break;
    case "closure":
      changeResource(opponent, "power", -2);
      addLog(state, `${PLAYER_META[current].name} plays ${card.name}. ${PLAYER_META[opponent].name} loses 2 Power.`);
      break;
    case "claim":
      state.players[current].historicalClaimReady = true;
      addLog(state, `${PLAYER_META[current].name} plays ${card.name} and gains +1 on the next combat roll.`);
      break;
    case "appeal":
      changeResource(current, "power", -3);
      if (checkImmediateVictories()) {
        render();
        return;
      }
      state.spaces[targetTempleId].units[opponent] -= 1;
      state.players[opponent].damaged += 1;
      addLog(state, `${PLAYER_META[current].name} plays ${card.name} and removes 1 enemy infantry from ${state.spaces[targetTempleId].label}.`);
      break;
    case "media":
      changeResource(current, "power", 2);
      addLog(state, `${PLAYER_META[current].name} plays ${card.name} and gains 2 Power.`);
      break;
    case "sabotage":
      changeResource(opponent, "supply", -2);
      addLog(state, `${PLAYER_META[current].name} plays ${card.name}. ${PLAYER_META[opponent].name} loses 2 Supply.`);
      break;
    default:
      break;
  }

  if (checkImmediateVictories()) {
    render();
    return;
  }

  drawCard(state, current, 1);
  addLog(state, `${PLAYER_META[current].name} draws a replacement card.`);
  state.pending = null;

  finishAction();
}

function forcePass() {
  if (hasAnyLegalAction(state.currentPlayer)) {
    return;
  }

  addLog(state, `${PLAYER_META[state.currentPlayer].name} has no legal action and ends the turn.`);
  finishAction();
}

function finishAction() {
  if (checkImmediateVictories()) {
    render();
    return;
  }

  finalizeTurn();
  render();
}

function finalizeTurn() {
  const current = state.currentPlayer;
  const opponent = getOpponent(current);

  if (state.players[opponent].diplomaticArmed) {
    if (getClaimCount(opponent) >= 2) {
      setWinner(
        opponent,
        `${PLAYER_META[opponent].name} maintained claims on 2 temples through the end of ${PLAYER_META[current].name}'s turn.`
      );
      return;
    }
    state.players[opponent].diplomaticArmed = false;
  }

  state.players[current].diplomaticArmed = getClaimCount(current) >= 2;
  if (state.players[current].diplomaticArmed) {
    addLog(state, `${PLAYER_META[current].name} is now one opponent turn away from Diplomatic Victory.`);
  }

  if (state.players[current].cannotAttackTurns > 0) {
    state.players[current].cannotAttackTurns -= 1;
  }

  if (state.players[current].frozenDeploymentTurns > 0) {
    state.players[current].frozenDeploymentTurns -= 1;
  }

  const currentIndex = state.turnOrder.indexOf(current);
  const nextIndex = (currentIndex + 1) % state.turnOrder.length;
  const nextPlayer = state.turnOrder[nextIndex];
  const endedRound = currentIndex === state.turnOrder.length - 1;

  if (endedRound && state.round >= state.maxRounds) {
    resolveCeasefire();
    return;
  }

  if (endedRound) {
    state.round += 1;
  }

  state.currentPlayer = nextPlayer;
  state.interstitial = true;
  state.pending = null;
}

function resolveCeasefire() {
  const templeDiff = getClaimCount("thailand") - getClaimCount("cambodia");
  if (templeDiff !== 0) {
    const winner = templeDiff > 0 ? "thailand" : "cambodia";
    setWinner(winner, `${PLAYER_META[winner].name} wins the ceasefire by claiming more temples.`);
    return;
  }

  const powerDiff = state.players.thailand.power - state.players.cambodia.power;
  if (powerDiff !== 0) {
    const winner = powerDiff > 0 ? "thailand" : "cambodia";
    setWinner(winner, `${PLAYER_META[winner].name} wins the ceasefire tiebreak with higher Power.`);
    return;
  }

  const supplyDiff = state.players.thailand.supply - state.players.cambodia.supply;
  if (supplyDiff !== 0) {
    const winner = supplyDiff > 0 ? "thailand" : "cambodia";
    setWinner(winner, `${PLAYER_META[winner].name} wins the ceasefire tiebreak with higher Supply.`);
    return;
  }

  state.gameOver = true;
  state.winner = null;
  state.victoryReason = "Round 10 ends in a complete diplomatic draw after all ceasefire tiebreakers are exhausted.";
  addLog(state, state.victoryReason);
}

function setWinner(playerId, reason) {
  state.gameOver = true;
  state.winner = playerId;
  state.victoryReason = reason;
  addLog(state, reason);
}

function checkImmediateVictories() {
  const thailand = state.players.thailand;
  const cambodia = state.players.cambodia;

  if (thailand.power <= 0 || thailand.supply <= 0) {
    setWinner("cambodia", "Cambodia wins a Resource Victory as Thailand hits 0 in a key resource.");
    return true;
  }

  if (cambodia.power <= 0 || cambodia.supply <= 0) {
    setWinner("thailand", "Thailand wins a Resource Victory as Cambodia hits 0 in a key resource.");
    return true;
  }

  if (hasMilitaryVictory("thailand")) {
    setWinner("thailand", "Thailand wins a Military Victory by occupying all 3 temples without contest.");
    return true;
  }

  if (hasMilitaryVictory("cambodia")) {
    setWinner("cambodia", "Cambodia wins a Military Victory by occupying all 3 temples without contest.");
    return true;
  }

  return false;
}

function hasMilitaryVictory(playerId) {
  return TEMPLE_IDS.every((templeId) => isTempleControlledBy(templeId, playerId));
}

function getDeploymentOptions(playerId) {
  const options = [];

  Object.values(state.spaces).forEach((space) => {
    if (space.units[playerId] < 1) {
      return;
    }

    if (space.type === "temple" && isContestedTemple(space.id)) {
      return;
    }

    space.neighbors.forEach((neighborId) => {
      const neighbor = state.spaces[neighborId];
      const enemyCapital = neighbor.type === "capital" && neighborId !== PLAYER_META[playerId].capital;
      if (enemyCapital) {
        return;
      }

      options.push({
        from: space.id,
        to: neighborId,
      });
    });
  });

  return options;
}

function getClaimOptions(playerId) {
  return TEMPLE_IDS.filter((templeId) => {
    const temple = state.spaces[templeId];
    return (
      isTempleControlledBy(templeId, playerId) &&
      temple.claim !== playerId &&
      availableFlags(playerId) > 0
    );
  });
}

function getAttackOptions(playerId) {
  return TEMPLE_IDS.filter((templeId) => {
    const temple = state.spaces[templeId];
    return temple.units[playerId] > 0 && temple.units[getOpponent(playerId)] > 0;
  });
}

function getRetreatOptions(playerId, fromTempleId) {
  const options = [PLAYER_META[playerId].capital];
  const neighbors = state.spaces[fromTempleId].neighbors.filter((spaceId) => {
    if (state.spaces[spaceId].type !== "temple") {
      return false;
    }
    return isTempleControlledBy(spaceId, playerId);
  });

  return [...new Set(options.concat(neighbors))];
}

function getUNAppealTargets(playerId) {
  const opponent = getOpponent(playerId);
  return TEMPLE_IDS.filter((templeId) => {
    const temple = state.spaces[templeId];
    if (temple.units[opponent] < 1) {
      return false;
    }

    return temple.neighbors.some(
      (neighborId) => state.spaces[neighborId].type === "temple" && isTempleControlledBy(neighborId, playerId)
    );
  });
}

function canPlayCard(playerId, cardId) {
  if (cardId === "appeal") {
    if (state.players[playerId].power < 3) {
      return {
        allowed: false,
        reason: "Need 3 Power to play UN Appeal.",
      };
    }

    if (getUNAppealTargets(playerId).length === 0) {
      return {
        allowed: false,
        reason: "No eligible adjacent enemy temple for UN Appeal.",
      };
    }
  }

  return { allowed: true, reason: "" };
}

function hasAnyLegalAction(playerId) {
  const player = state.players[playerId];
  return Boolean(
    (player.supply > 0 && player.frozenDeploymentTurns === 0 && getDeploymentOptions(playerId).length) ||
      (player.power > 0 && getClaimOptions(playerId).length) ||
      (player.power > 0 && player.cannotAttackTurns === 0 && getAttackOptions(playerId).length) ||
      (player.power > 0 && player.supply > 0 && player.damaged > 0) ||
      player.hand.some((cardId) => canPlayCard(playerId, cardId).allowed)
  );
}

function autoClaimTemple(playerId, templeId) {
  if (
    availableFlags(playerId) < 1 ||
    !isTempleControlledBy(templeId, playerId) ||
    state.spaces[templeId].claim === playerId
  ) {
    return;
  }

  state.spaces[templeId].claim = playerId;
  addLog(state, `${PLAYER_META[playerId].name} secures ${state.spaces[templeId].label} and plants a flag immediately.`);
}

function getTempleState(spaceId) {
  const space = state.spaces[spaceId];
  if (space.type !== "temple") {
    return "";
  }

  if (space.units.thailand > 0 && space.units.cambodia > 0) {
    return "Contested";
  }

  if (space.claim) {
    return "Claimed";
  }

  if (space.units.thailand > 0 || space.units.cambodia > 0) {
    return "Occupied";
  }

  return "Empty";
}

function isContestedTemple(spaceId) {
  const space = state.spaces[spaceId];
  return space.type === "temple" && space.units.thailand > 0 && space.units.cambodia > 0;
}

function isTempleControlledBy(spaceId, playerId) {
  const temple = state.spaces[spaceId];
  return temple.type === "temple" && temple.units[playerId] > 0 && temple.units[getOpponent(playerId)] === 0;
}

function availableFlags(playerId) {
  return 3 - getClaimCount(playerId);
}

function getClaimCount(playerId) {
  return TEMPLE_IDS.filter((templeId) => state.spaces[templeId].claim === playerId).length;
}

function getPlayerStatuses(playerId) {
  const statuses = [];
  if (state.players[playerId].cannotAttackTurns > 0) {
    statuses.push("UN Intervention");
  }
  if (state.players[playerId].frozenDeploymentTurns > 0) {
    statuses.push("Deployment Frozen");
  }
  if (state.players[playerId].historicalClaimReady) {
    statuses.push("Historical Claim Ready");
  }
  if (state.players[playerId].diplomaticArmed) {
    statuses.push("Diplomatic Pressure");
  }
  return statuses;
}

function changeResource(playerId, resource, delta) {
  const player = state.players[playerId];
  player[resource] = Math.max(0, Math.min(MAX_RESOURCE, player[resource] + delta));
}

function getOpponent(playerId) {
  return playerId === "thailand" ? "cambodia" : "thailand";
}

function rollDie() {
  return Math.floor(Math.random() * 6) + 1;
}
