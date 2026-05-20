/**
 * Application Bancaire — logique alignée sur le TP Java (Agence, Client, Compte, ComptePayant, CompteEpargne).
 * Persistance : localStorage
 */

const STORAGE_KEY = "applicationBancaire_v1";
const MAX_COMPTES_PAR_CLIENT = 4;
const TAUX_OPERATION_PAYANT = 5;
const TAUX_INTERET_EPARGNE = 6;

/** @type {{
 *   agenceCounter: number,
 *   clientCounter: number,
 *   compteCounter: number,
 *   agences: { id: string, numero: string, adresse: string }[],
 *   clients: { id: string, code: string, nom: string, prenom: string, adresse: string, agenceId: string }[],
 *   comptes: { id: string, code: string, type: 'epargne'|'payant', solde: number, clientId: string, agenceId: string }[]
 * }} */
let state = {
  agenceCounter: 0,
  clientCounter: 0,
  compteCounter: 0,
  agences: [],
  clients: [],
  comptes: [],
};

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { ...state, ...parsed };
    }
  } catch (e) {
    console.warn("Chargement impossible", e);
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function formatDh(n) {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
}

function getAgence(id) {
  return state.agences.find((a) => a.id === id);
}

function getClient(id) {
  return state.clients.find((c) => c.id === id);
}

function getCompte(id) {
  return state.comptes.find((c) => c.id === id);
}

function comptesPourClient(clientId) {
  return state.comptes.filter((c) => c.clientId === clientId);
}

/** Dépôt : épargne = base ; payant = depo() du TP */
function deposer(compte, montant) {
  if (compte.type === "payant") {
    compte.solde += montant;
    compte.solde -= (montant * TAUX_OPERATION_PAYANT) / 100;
  } else {
    compte.solde += montant;
  }
}

/** Retrait : épargne = base ; payant = ret() du TP */
function retirer(compte, montant) {
  if (compte.type === "payant") {
    compte.solde -= montant;
    compte.solde -= (montant * TAUX_OPERATION_PAYANT) / 100;
  } else {
    compte.solde -= montant;
  }
}

function calculInteretEpargne(compte) {
  if (compte.type !== "epargne") return;
  const interet = (compte.solde * TAUX_INTERET_EPARGNE) / 100;
  compte.solde += interet;
}

function soldeTotalClient(clientId) {
  return comptesPourClient(clientId).reduce((s, c) => s + c.solde, 0);
}

function encoursTotal() {
  return state.comptes.reduce((s, c) => s + c.solde, 0);
}

function classementClients() {
  return [...state.clients]
    .map((cl) => ({ client: cl, total: soldeTotalClient(cl.id) }))
    .sort((a, b) => b.total - a.total);
}

// ——— Rendu ———

let compteFilter = "all";

function renderStats() {
  document.getElementById("stat-agences").textContent = String(state.agences.length);
  document.getElementById("stat-clients").textContent = String(state.clients.length);
  document.getElementById("stat-comptes").textContent = String(state.comptes.length);
  document.getElementById("stat-solde").textContent = formatDh(encoursTotal());
}

function fillAgenceSelects() {
  const selClient = document.getElementById("select-client-agence");
  const opts = ['<option value="">— Choisir —</option>']
    .concat(state.agences.map((a) => `<option value="${a.id}">${escapeHtml(a.numero)} — ${escapeHtml(a.adresse)}</option>`))
    .join("");
  selClient.innerHTML = opts;
}

function fillClientSelects() {
  const selCompte = document.getElementById("select-compte-client");
  const selOp = document.getElementById("select-op-compte");
  const selInt = document.getElementById("select-interet-compte");

  const lines = state.clients.map(
    (c) => {
      const ag = getAgence(c.agenceId);
      const label = `${c.code} — ${c.nom} ${c.prenom}${ag ? ` (${ag.adresse})` : ""}`;
      return `<option value="${c.id}">${escapeHtml(label)}</option>`;
    }
  );

  selCompte.innerHTML =
    lines.length === 0
      ? '<option value="">Aucun client — créez-en un</option>'
      : '<option value="">— Choisir —</option>' + lines.join("");

  const compteOpts = state.comptes.map((c) => {
    const cl = getClient(c.clientId);
    const typeLabel = c.type === "epargne" ? "Épargne" : "Payant";
    const label = `${c.code} — ${typeLabel} — ${cl ? cl.nom + " " + cl.prenom : "?"}`;
    return `<option value="${c.id}">${escapeHtml(label)}</option>`;
  });
  const compteHtml =
    compteOpts.length === 0
      ? '<option value="">Aucun compte</option>'
      : '<option value="">— Choisir —</option>' + compteOpts.join("");
  selOp.innerHTML = compteHtml;

  const epargneOnly = state.comptes.filter((c) => c.type === "epargne");
  selInt.innerHTML =
    epargneOnly.length === 0
      ? '<option value="">Aucun compte épargne</option>'
      : '<option value="">— Compte épargne —</option>' +
        epargneOnly.map((c) => {
          const cl = getClient(c.clientId);
          return `<option value="${c.id}">${escapeHtml(c.code + " — " + (cl ? cl.nom : ""))}</option>`;
        }).join("");
}

function escapeHtml(s) {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}

function renderAgences() {
  const el = document.getElementById("list-agences");
  if (state.agences.length === 0) {
    el.innerHTML = '<p class="empty">Aucune agence pour l’instant.</p>';
    return;
  }
  el.innerHTML = state.agences
    .map(
      (a) => `
    <div class="list-item">
      <strong>${escapeHtml(a.numero)}</strong>
      <span class="meta">${escapeHtml(a.adresse)}</span>
    </div>`
    )
    .join("");
}

function renderClients() {
  const el = document.getElementById("list-clients");
  if (state.clients.length === 0) {
    el.innerHTML = '<p class="empty">Aucun client.</p>';
    return;
  }
  el.innerHTML = state.clients
    .map((c) => {
      const ag = getAgence(c.agenceId);
      const n = comptesPourClient(c.id).length;
      return `
    <div class="list-item">
      <strong>${escapeHtml(c.code)}</strong> ${escapeHtml(c.nom)} ${escapeHtml(c.prenom)}
      <span class="meta">${escapeHtml(c.adresse)} · ${ag ? escapeHtml(ag.numero) + " — " + escapeHtml(ag.adresse) : "Agence ?"} · ${n} compte(s)</span>
    </div>`;
    })
    .join("");
}

function renderComptes() {
  const el = document.getElementById("list-comptes");
  let list = state.comptes;
  if (compteFilter === "epargne") list = list.filter((c) => c.type === "epargne");
  if (compteFilter === "payant") list = list.filter((c) => c.type === "payant");

  if (list.length === 0) {
    el.innerHTML = '<p class="empty">Aucun compte à afficher.</p>';
    return;
  }
  el.innerHTML = list
    .map((c) => {
      const cl = getClient(c.clientId);
      const typeLabel = c.type === "epargne" ? "Compte épargne" : "Compte payant";
      return `
    <div class="list-item" data-compte-id="${c.id}">
      <strong>${escapeHtml(c.code)}</strong> — ${typeLabel}
      <span class="meta">Propriétaire : ${cl ? escapeHtml(cl.nom + " " + cl.prenom) : "?"} · Solde : ${formatDh(c.solde)} DH</span>
    </div>`;
    })
    .join("");

  el.querySelectorAll(".list-item[data-compte-id]").forEach((node) => {
    node.addEventListener("click", () => {
      const id = node.getAttribute("data-compte-id");
      document.getElementById("select-op-compte").value = id;
      updateDetailCompte(id);
    });
  });
}

function updateDetailCompte(compteId) {
  const box = document.getElementById("detail-compte");
  if (!compteId) {
    box.innerHTML = '<span class="muted">Choisissez un compte.</span>';
    box.classList.add("muted");
    return;
  }
  const c = getCompte(compteId);
  if (!c) {
    box.innerHTML = "Compte introuvable.";
    return;
  }
  const cl = getClient(c.clientId);
  const ag = cl ? getAgence(cl.agenceId) : null;
  box.classList.remove("muted");
  box.innerHTML = `
    <dl>
      <dt>Code</dt><dd>${escapeHtml(c.code)}</dd>
      <dt>Type</dt><dd>${c.type === "epargne" ? "Épargne (intérêts " + TAUX_INTERET_EPARGNE + " %)" : "Payant (frais " + TAUX_OPERATION_PAYANT + " %)"}</dd>
      <dt>Solde</dt><dd>${formatDh(c.solde)} DH</dd>
      <dt>Client</dt><dd>${cl ? escapeHtml(cl.code + " — " + cl.nom + " " + cl.prenom) : "—"}</dd>
      <dt>Agence</dt><dd>${ag ? escapeHtml(ag.numero + " — " + ag.adresse) : "—"}</dd>
    </dl>`;
}

function renderClassement() {
  const el = document.getElementById("list-classement");
  const ranked = classementClients();
  if (ranked.length === 0) {
    el.innerHTML = '<p class="empty">Aucun client.</p>';
    return;
  }
  el.innerHTML = ranked
    .map(
      (row, i) => `
    <div class="list-item">
      <span><span class="rank-badge">#${i + 1}</span> <strong>${escapeHtml(row.client.code)}</strong> ${escapeHtml(row.client.nom)} ${escapeHtml(row.client.prenom)}</span>
      <span>${formatDh(row.total)} DH</span>
    </div>`
    )
    .join("");
}

function refreshAll() {
  renderStats();
  fillAgenceSelects();
  fillClientSelects();
  renderAgences();
  renderClients();
  renderComptes();
  renderClassement();
  const opSel = document.getElementById("select-op-compte").value;
  if (opSel) updateDetailCompte(opSel);
}

// ——— Formulaires ———

document.getElementById("form-agence").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const adresse = String(fd.get("adresse") || "").trim();
  if (!adresse) return;
  state.agenceCounter += 1;
  state.agences.push({
    id: uid("ag"),
    numero: "Agence:" + state.agenceCounter,
    adresse,
  });
  e.target.reset();
  save();
  refreshAll();
});

document.getElementById("form-client").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const nom = String(fd.get("nom") || "").trim();
  const prenom = String(fd.get("prenom") || "").trim();
  const adresse = String(fd.get("adresseClient") || "").trim();
  const agenceId = String(fd.get("agenceId") || "");
  if (!nom || !prenom || !adresse || !agenceId) return;
  if (!getAgence(agenceId)) return;
  state.clientCounter += 1;
  state.clients.push({
    id: uid("cl"),
    code: "Client:" + state.clientCounter,
    nom,
    prenom,
    adresse,
    agenceId,
  });
  e.target.reset();
  save();
  refreshAll();
});

document.getElementById("form-compte").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const clientId = String(fd.get("clientId") || "");
  const type = /** @type {'epargne'|'payant'} */ (fd.get("type") || "epargne");
  const solde = Number(fd.get("solde"));
  if (!clientId || !getClient(clientId)) return;
  if (comptesPourClient(clientId).length >= MAX_COMPTES_PAR_CLIENT) {
    alert("Nombre de comptes maximum atteint (4) pour ce client.");
    return;
  }
  const cl = getClient(clientId);
  state.compteCounter += 1;
  const compte = {
    id: uid("cp"),
    code: "Compte:" + state.compteCounter,
    type: type === "payant" ? "payant" : "epargne",
    solde: Number.isFinite(solde) ? Math.max(0, solde) : 0,
    clientId,
    agenceId: cl.agenceId,
  };
  state.comptes.push(compte);
  e.target.reset();
  save();
  refreshAll();
});

document.getElementById("form-op").addEventListener("submit", (e) => {
  e.preventDefault();
  const submitter = e.submitter;
  const action = submitter && submitter.getAttribute("value");
  const fd = new FormData(e.target);
  const compteId = String(fd.get("compteId") || "");
  const montant = Number(fd.get("montant"));
  const c = getCompte(compteId);
  if (!c || !Number.isFinite(montant) || montant <= 0) return;
  if (action === "depot") {
    deposer(c, montant);
  } else if (action === "retrait") {
    retirer(c, montant);
  }
  save();
  refreshAll();
  updateDetailCompte(compteId);
});

document.getElementById("form-interet").addEventListener("submit", (e) => {
  e.preventDefault();
  const sel = document.getElementById("select-interet-compte");
  const compteId = sel.value;
  const c = getCompte(compteId);
  if (!c || c.type !== "epargne") {
    alert("Choisissez un compte épargne.");
    return;
  }
  calculInteretEpargne(c);
  save();
  refreshAll();
  updateDetailCompte(compteId);
});

document.getElementById("select-op-compte").addEventListener("change", (e) => {
  updateDetailCompte(e.target.value);
});

document.querySelectorAll(".chip[data-filter]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip[data-filter]").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    compteFilter = chip.getAttribute("data-filter") || "all";
    renderComptes();
  });
});

document.querySelectorAll(".tab[data-panel]").forEach((tab) => {
  tab.addEventListener("click", () => {
    const panelId = tab.getAttribute("data-panel");
    document.querySelectorAll(".tab").forEach((t) => {
      t.classList.toggle("active", t === tab);
      t.setAttribute("aria-selected", t === tab ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach((p) => {
      p.classList.toggle("active", p.id === "panel-" + panelId);
    });
  });
});

function seedDemo() {
  state.agenceCounter = 0;
  state.clientCounter = 0;
  state.compteCounter = 0;
  state.agences = [];
  state.clients = [];
  state.comptes = [];

  state.agenceCounter += 1;
  const agId = uid("ag");
  state.agences.push({ id: agId, numero: "Agence:" + state.agenceCounter, adresse: "Agadir-batoire" });

  function addClient(nom, prenom, adr) {
    state.clientCounter += 1;
    const id = uid("cl");
    state.clients.push({
      id,
      code: "Client:" + state.clientCounter,
      nom,
      prenom,
      adresse: adr,
      agenceId: agId,
    });
    return id;
  }

  const c1 = addClient("Dani", "Soulaimane", "Agadir");
  const c2 = addClient("Soumir", "Mouad", "Eljadida");
  const c3 = addClient("Safih", "Abdelhakim", "Casablanca");
  const c4 = addClient("Messoudi", "Zouhair", "Bouzniqa");

  function addCompte(type, solde, clientId) {
    state.compteCounter += 1;
    state.comptes.push({
      id: uid("cp"),
      code: "Compte:" + state.compteCounter,
      type,
      solde,
      clientId,
      agenceId: agId,
    });
  }

  addCompte("epargne", 10000, c1);
  addCompte("payant", 2500, c2);
  addCompte("payant", 3000, c3);
  addCompte("payant", 0, c3);
  addCompte("payant", 0, c4);
  addCompte("epargne", 2300, c4);

  const cp1 = state.comptes.find((x) => x.clientId === c1 && x.type === "epargne");
  if (cp1) {
    deposer(cp1, 1000);
    retirer(cp1, 500);
  }

  save();
}

document.getElementById("btnReset").addEventListener("click", () => {
  if (confirm("Réinitialiser toutes les données et charger la démo du TP (Agadir-batoire, 4 clients, etc.) ?")) {
    seedDemo();
    refreshAll();
  }
});

// Init
load();
if (state.agences.length === 0) {
  seedDemo();
}
refreshAll();
