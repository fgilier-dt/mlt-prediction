/**
 * User documentation, in French and English. Pure module (no React, no SDK) so the same content
 * feeds the in-app page and the standalone HTML/PDF built by scripts/build-docs.ts.
 * Inline markup: **bold** and `code`.
 */
export type Block =
  | { p: string }
  | { ul: string[] }
  | { table: { head: string[]; rows: string[][] } }
  | { code: string }
  | { note: string };
export interface Section { title: string; blocks: Block[] }
export interface Doc { title: string; subtitle: string; version: string; sections: Section[] }

export const DOC_VERSION = "0.9.1";

const EN: Doc = {
  title: "Metrics, Logs, Traces Prediction",
  subtitle: "User guide",
  version: DOC_VERSION,
  sections: [
    {
      title: "What the app does",
      blocks: [
        { p: "A Dynatrace app that answers the cost questions of **Dynatrace SaaS / Grail** customers (Dynatrace Platform Subscription, DPS):" },
        { ul: ["If I increase my log retention, how much will it cost?", "If I ingest 5 GB more logs, how much will it cost?", "If I query this dashboard 30 times, how much will it cost?"] },
        { p: "It covers **metrics, logs and traces**: today's cost (deduced from the tenant's billing events) and the predicted cost after the changes you enter. The interface is available in **French and English** (FR | EN buttons)." },
        { note: "Costs are **estimates** computed from billing events and the rates in use. This is not an invoice. For contractual figures: Account Management > Subscription." },
      ],
    },
    {
      title: "1. Using the app",
      blocks: [
        { p: "Three steps guide you when the app opens." },
        { table: { head: ["Step", "Action", "Result"], rows: [
          ["**1. Load your current usage** (required)", "Button *Load my current usage*", "Reads the billing events of the last 7 full days and the settings of your log buckets. Without it there is no current cost and the scenarios start from zero."],
          ["**2. Check your rate card**", "Button *Set my rates* (opens **Settings**)", "Replaces the public list prices by those of your contract. The step turns green when contract rates are in use."],
          ["**3. Enter scenarios and read the Overview**", "Metrics, Logs, Traces and Dashboards tabs, then *Open Overview*", "Each change you enter is added to the prediction."],
        ] } },
        { p: "**The tabs**" },
        { table: { head: ["Tab", "Content"], rows: [
          ["**Overview**", "Tiles *Current cost / month*, *Predicted cost / month* and *Change per month* (yearly amount below). A table per capability (ingest, retention, queries) with current usage, current cost, change and predicted cost, a **subtotal per signal** and a total."],
          ["**Metrics**", "Extra ingest (millions of data points/day) and retention increase. No query cost: metric queries are not billed."],
          ["**Logs**", "Extra ingest (with a target bucket), retention increase **per bucket**, extra queries."],
          ["**Traces**", "Extra ingest, retention increase, extra queries."],
          ["**Dashboards**", "Pick an existing dashboard, runs per month, measure the data its tiles scan. **Advanced** section: editable DQL per tile, billed data type, scanned volume, tile-by-tile measurement."],
          ["**Rate card**", "The rates in use (metrics, logs, traces), editable; *Reset to list prices*; *Save as team rates*."],
          ["**Settings**", "Rate card access in three steps: 1. enter the account UUID and the vault ID, 2. test the connection, 3. fetch the rate card. Manual JSON import as an alternative."],
          ["**Documentation**", "This guide (button at the top right of the app), with a PDF download."],
        ] } },
        { p: "Scenarios stay entered from one tab to the other and feed the Overview continuously. They all start at **0**." },
      ],
    },
    {
      title: "2. How costs are computed",
      blocks: [
        { p: "Monthly amounts use **30.4375 days per month**. The yearly cost is the monthly cost × 12 (no seasonality)." },
        { p: "**Current cost.** Daily averages over the last full days (UTC), read from `dt.system.events` (`event.kind == \"BILLING_USAGE_EVENT\"`, de-duplicated on `event.id`, with a 2 h margin for the emission delay)." },
        { table: { head: ["Signal", "Ingest", "Retention", "Queries"], rows: [
          ["Logs", "`Log Management & Analytics - Ingest & Process` (`billed_bytes`)", "`… - Retain` and `… - Retain with Included Queries`", "`… - Query`"],
          ["Metrics", "`Metrics - Ingest & Process` (`data_points`)", "`Metrics - Retain`", "not billed"],
          ["Traces", "`Traces - Ingest & Process` (`ingested_bytes`)", "`Traces - Retain`", "`Traces - Query`"],
        ] } },
        { p: "Retention events are **hourly**: the average stored volume is *(sum of one day) ÷ 24 GiB*, not the raw sum." },
        { p: "**Scenarios**" },
        { ul: [
          "**Retention** (logs, per bucket): stored volume = daily ingest × days; extra monthly cost = daily ingest × (new days − current days) × Retain rate × 30.4375. It is reached progressively: the app tells you after how many months.",
          "**Retention** (metrics, traces): the stored volume scales linearly with retention.",
          "**Extra ingest**: ingest cost + retention cost of that data for N days; brought to a month if the volume repeats. For metrics, the retained size per data point is **deduced from the customer's own billing**.",
          "**Queries**: GB scanned × number of runs × Query rate. The cost depends on the **scanned** volume, not on the number of records returned.",
          "**Dashboard**: each tile is run once to read `scannedBytes`; cost = sum of tiles × runs per month. A tile's data type is detected from its DQL: `fetch logs` → logs rate, `fetch spans` → traces rate, `timeseries` → not billed, anything else → logs rate (approximation). The volume already billed to the dashboard over 30 days is shown for information.",
        ] },
        { p: "**Rates.** Three sources, in priority order: **team rates** (app settings), the copy in the browser, then the default **list prices**. Default list prices (USD, indicative public values to replace by your contract): logs $0.20/GiB ingest, $0.0007/GiB-day retention, $0.0035/GiB scanned; metrics $0.0000015/data point; traces $0.20/GiB, $0.0007/GiB-day, $0.0035/GiB scanned." },
      ],
    },
    {
      title: "3. Known limits",
      blocks: [
        { ul: [
          "**Included volume**: metrics and traces ingest is shown **before deducting the volume included** with host monitoring. The real current cost may be lower.",
          "**Scope**: events (bizevents…), host monitoring, RUM, Synthetic and other capabilities are not covered. A dashboard tile on other data is priced at the logs rate.",
          "**Deduced retention**: if the bucket settings cannot be read, the current retention is deduced from the billed Retain volume; it is an estimate.",
          "**Split by bucket**: uses `usage.bucket` of the ingest events when present; otherwise the volume is deduced (Retain volume ÷ bucket retention) and the remainder goes to `default_logs`.",
          "**Dashboards with variables** (`$Var`): replace the variable by a value in the DQL before measuring.",
          "**Measuring** really runs the queries, which are **billed** like any query.",
          "**Rate card**: the card valid today is used (otherwise the most recent). After a contract renewal, fetch it again and *Save as team rates*.",
        ] },
      ],
    },
    {
      title: "4. Installation",
      blocks: [
        { p: "**Prerequisites:** a **Dynatrace SaaS** tenant under **DPS** (Grail) — a classic license has no billing events; Node.js and npm; the right to install apps on the tenant." },
        { code: "npm install\n# set environmentUrl in app.config.json (https://<tenant>.apps.dynatrace.com)\nnpm run typecheck && npm test\nnpm start          # development mode\nnpx dt-app deploy  # build + install on the tenant" },
        { note: "The tenant **refuses to reinstall the same version with different content**: increment the version (in `app.config.json` and `package.json`) on every deployment." },
        { p: "**App scopes** (declared in `app.config.json`, accepted at first launch; users also need them in their own Dynatrace role):" },
        { table: { head: ["Scope", "Purpose"], rows: [
          ["`storage:system:read`", "Read billing events (`dt.system.events`)"],
          ["`storage:bucket-definitions:read`, `storage:buckets:read`", "Configured retention of log buckets"],
          ["`storage:logs:read`, `storage:spans:read`, `storage:metrics:read`, `storage:events:read`", "Measure the volume scanned by dashboard tiles"],
          ["`document:documents:read`", "List dashboards and read their tiles"],
          ["`app-settings:objects:read`, `app-settings:objects:write`", "Read / save team rates"],
          ["`environment-api:credentials:read`", "Read the OAuth client in the vault (server side only)"],
        ] } },
        { p: "**Rate card access (once per tenant)**" },
        { ul: [
          "**OAuth client of the account**: Account Management > Identity & access management > OAuth clients. Scope **`account-uac-read`**, permission **`account-viewer`**. Note the client ID, the secret (shown once) and the **account UUID**.",
          "**Credential vault** (Credential vault app): create an entry of type **Username/Password** (client ID / client secret) with scope **APP_ENGINE**. Note its ID `CREDENTIALS_VAULT-…`.",
          "**Outbound connections**: allow `sso.dynatrace.com` and `api.dynatrace.com` (setting `builtin:dt-javascript-runtime.allowed-outbound-connections`).",
          "In the app: *Settings*, steps 1 to 3.",
        ] },
      ],
    },
    {
      title: "5. Stored data and security",
      blocks: [
        { ul: [
          "**OAuth secret**: only in the credential vault. It is read by a server-side function and is never sent to the browser nor included in an error message.",
          "**Browser** (`localStorage`): `rates.v1` (rates and their origin), `rc.acct` and `rc.vault` (account UUID and vault ID, not secret), `lang` (language).",
          "**App settings** (schema `team-rates`): rates shared by all users. Read for everyone, write limited to the user who saved them first and admins.",
          "No data is sent to an external service other than `sso.dynatrace.com` and `api.dynatrace.com` (rate card retrieval).",
        ] },
      ],
    },
    {
      title: "6. Troubleshooting",
      blocks: [
        { table: { head: ["Message", "Probable cause"], rows: [
          ["*The account UUID / vault ID is not valid*", "Wrong format; the button stays disabled."],
          ["*No vault entry with this ID*", "The ID does not exist (typo). Copy it from the Credential vault app."],
          ["*The vault entry cannot be read by this app*", "The entry scope is not `APP_ENGINE`."],
          ["*The vault entry must be of type Username/Password*", "Wrong entry type."],
          ["*The OAuth token request failed (HTTP …)*", "Wrong client ID/secret in the vault, or wrong account UUID."],
          ["*The rate card API call failed (HTTP 401/403)*", "The OAuth client lacks the `account-viewer` permission, or the token does not match the account."],
          ["Failure without detail / `fetch failed`", "`sso.dynatrace.com` or `api.dynatrace.com` are not allowed as outbound connections."],
          ["*Load usage*: billing error", "Tenant not on DPS, or `storage:system:read` missing."],
          ["Empty dashboard list", "`document:documents:read` missing."],
          ["Empty tile list for a dashboard", "The dashboard has no data tile with a DQL query."],
          ["A rate of the import appears under “Not found”", "The capability name in the rate card differs from the expected one (e.g. `Traces - Query`)."],
          ["Icon or screen unchanged after a deployment", "Browser cache: Ctrl+F5."],
        ] } },
      ],
    },
  ],
};

const FR: Doc = {
  title: "Metrics, Logs, Traces Prediction",
  subtitle: "Guide d'utilisation",
  version: DOC_VERSION,
  sections: [
    {
      title: "Ce que fait l'app",
      blocks: [
        { p: "Application Dynatrace qui répond aux questions de coût des clients **Dynatrace SaaS / Grail** (Dynatrace Platform Subscription, DPS) :" },
        { ul: ["Si j'augmente ma rétention de logs, combien ça va me coûter ?", "Si j'ingère 5 Go de logs en plus, combien ça va me coûter ?", "Si je requête 30 fois ce dashboard, combien ça va me coûter ?"] },
        { p: "Elle couvre les **métriques, les logs et les traces** : coût actuel (déduit des événements de facturation du tenant) et coût prédit après les changements saisis. L'interface est disponible en **français et en anglais** (boutons FR | EN)." },
        { note: "Les coûts sont des **estimations** calculées à partir des événements de facturation et des tarifs utilisés. Ce n'est pas une facture. Pour les chiffres contractuels : Account Management > Subscription." },
      ],
    },
    {
      title: "1. Utiliser l'app",
      blocks: [
        { p: "Trois étapes guident l'utilisateur à l'ouverture." },
        { table: { head: ["Étape", "Action", "Résultat"], rows: [
          ["**1. Charger l'usage actuel** (obligatoire)", "Bouton *Charger mon usage actuel*", "Lit les événements de facturation des 7 derniers jours complets et les réglages des buckets de logs. Sans cela, il n'y a pas de coût actuel et les scénarios partent de zéro."],
          ["**2. Vérifier la grille tarifaire**", "Bouton *Définir mes tarifs* (ouvre **Paramètres**)", "Remplace les tarifs catalogue par ceux du contrat. L'étape passe au vert quand des tarifs de contrat sont utilisés."],
          ["**3. Saisir les scénarios et lire la vue d'ensemble**", "Onglets Métriques, Logs, Traces, Dashboards, puis *Ouvrir la vue d'ensemble*", "Chaque changement saisi s'ajoute à la prédiction."],
        ] } },
        { p: "**Les onglets**" },
        { table: { head: ["Onglet", "Contenu"], rows: [
          ["**Vue d'ensemble**", "Tuiles *Coût actuel / mois*, *Coût prédit / mois* et *Variation par mois* (montant annuel dessous). Tableau par capacité (ingestion, rétention, requêtes) avec usage actuel, coût actuel, variation et coût prédit, un **sous-total par signal** et un total."],
          ["**Métriques**", "Ingestion supplémentaire (millions de data points/jour) et augmentation de rétention. Pas de coût de requête : les requêtes sur les métriques ne sont pas facturées."],
          ["**Logs**", "Ingestion supplémentaire (avec choix du bucket cible), augmentation de rétention **par bucket**, requêtes supplémentaires."],
          ["**Traces**", "Ingestion supplémentaire, augmentation de rétention, requêtes supplémentaires."],
          ["**Dashboards**", "Choix d'un dashboard existant, exécutions par mois, mesure du volume scanné par ses tuiles. Section **Avancé** : DQL de chaque tuile modifiable, type de données facturé, volume scanné, mesure tuile par tuile."],
          ["**Grille tarifaire**", "Les tarifs utilisés (métriques, logs, traces), modifiables ; *Revenir aux tarifs catalogue* ; *Enregistrer comme tarifs d'équipe*."],
          ["**Paramètres**", "Accès à la rate card en trois étapes : 1. saisir l'UUID du compte et l'ID du coffre, 2. tester la connexion, 3. récupérer la rate card. Import manuel du JSON en alternative."],
          ["**Documentation**", "Ce guide (bouton en haut à droite de l'app), avec téléchargement en PDF."],
        ] } },
        { p: "Les scénarios restent saisis d'un onglet à l'autre et alimentent la vue d'ensemble en continu. Ils partent tous de **0**." },
      ],
    },
    {
      title: "2. Comment les coûts sont calculés",
      blocks: [
        { p: "Les montants mensuels utilisent **30,4375 jours par mois**. Le coût annuel est le coût mensuel × 12 (pas de saisonnalité)." },
        { p: "**Coût actuel.** Moyennes par jour sur les derniers jours complets (UTC), lues dans `dt.system.events` (`event.kind == \"BILLING_USAGE_EVENT\"`, dédoublonné sur `event.id`, avec une marge de 2 h pour le délai d'émission)." },
        { table: { head: ["Signal", "Ingestion", "Rétention", "Requêtes"], rows: [
          ["Logs", "`Log Management & Analytics - Ingest & Process` (`billed_bytes`)", "`… - Retain` et `… - Retain with Included Queries`", "`… - Query`"],
          ["Métriques", "`Metrics - Ingest & Process` (`data_points`)", "`Metrics - Retain`", "non facturé"],
          ["Traces", "`Traces - Ingest & Process` (`ingested_bytes`)", "`Traces - Retain`", "`Traces - Query`"],
        ] } },
        { p: "Les événements de rétention sont **horaires** : le volume moyen stocké vaut *(somme d'une journée) ÷ 24 GiB*, et non la somme brute." },
        { p: "**Scénarios**" },
        { ul: [
          "**Rétention** (logs, par bucket) : volume stocké = ingestion/jour × jours ; surcoût mensuel = ingestion/jour × (nouveaux jours − jours actuels) × tarif Retain × 30,4375. Atteint progressivement : l'app indique après combien de mois.",
          "**Rétention** (métriques, traces) : le volume stocké évolue linéairement avec la rétention.",
          "**Ingestion supplémentaire** : coût d'ingestion + coût de rétention de ces données pendant N jours ; ramené au mois si le volume se répète. Pour les métriques, la taille conservée par data point est **déduite de la facturation du client**.",
          "**Requêtes** : Go scannés × nombre d'exécutions × tarif Query. Le coût dépend du volume **scanné**, pas du nombre d'enregistrements renvoyés.",
          "**Dashboard** : chaque tuile est exécutée une fois pour lire `scannedBytes` ; coût = somme des tuiles × exécutions par mois. Le type de données d'une tuile est détecté sur sa DQL : `fetch logs` → tarif logs, `fetch spans` → tarif traces, `timeseries` → non facturé, autre → tarif logs (approximation). Le volume déjà facturé au dashboard sur 30 jours est affiché à titre indicatif.",
        ] },
        { p: "**Tarifs.** Trois sources, par ordre de priorité : **tarifs d'équipe** (réglages de l'app), copie dans le navigateur, **tarifs catalogue** par défaut. Tarifs catalogue par défaut (USD, valeurs publiques indicatives à remplacer par celles du contrat) : logs 0,20 $/GiB d'ingestion, 0,0007 $/GiB-jour de rétention, 0,0035 $/GiB scanné ; métriques 0,0000015 $/data point ; traces 0,20 $/GiB, 0,0007 $/GiB-jour, 0,0035 $/GiB scanné." },
      ],
    },
    {
      title: "3. Limites connues",
      blocks: [
        { ul: [
          "**Volume inclus** : l'ingestion des métriques et des traces est affichée **avant déduction du volume inclus** avec la supervision des hôtes. Le coût actuel réel peut être plus bas.",
          "**Périmètre** : événements (bizevents…), supervision des hôtes, RUM, Synthetic et autres capacités ne sont pas couverts. Une tuile de dashboard sur d'autres données est chiffrée au tarif des logs.",
          "**Rétention déduite** : si les réglages des buckets ne sont pas lisibles, la rétention actuelle est déduite du volume Retain facturé ; c'est une estimation.",
          "**Ventilation par bucket** : elle utilise `usage.bucket` des événements d'ingestion quand il est présent ; sinon le volume est déduit (volume Retain ÷ rétention du bucket), et le reste est attribué à `default_logs`.",
          "**Dashboards avec variables** (`$Var`) : remplacer la variable par une valeur dans la DQL avant la mesure.",
          "**Mesure** : « Mesurer » exécute réellement les requêtes, qui sont **facturées** comme n'importe quelle requête.",
          "**Rate card** : la carte valide aujourd'hui est utilisée (sinon la plus récente). Après un renouvellement de contrat, refaire la récupération et *Enregistrer comme tarifs d'équipe*.",
        ] },
      ],
    },
    {
      title: "4. Installation",
      blocks: [
        { p: "**Prérequis :** un tenant **Dynatrace SaaS** sous **DPS** (Grail) — sur une licence classique, il n'y a pas d'événements de facturation ; Node.js et npm ; le droit d'installer des apps sur le tenant." },
        { code: "npm install\n# renseigner environmentUrl dans app.config.json (https://<tenant>.apps.dynatrace.com)\nnpm run typecheck && npm test\nnpm start          # mode développement\nnpx dt-app deploy  # build + installation sur le tenant" },
        { note: "Le tenant **refuse de réinstaller une même version avec un contenu différent** : incrémenter la version (dans `app.config.json` et `package.json`) à chaque déploiement." },
        { p: "**Droits (scopes) de l'app** (déclarés dans `app.config.json`, à accepter au premier lancement ; les utilisateurs doivent aussi les avoir dans leur propre rôle Dynatrace) :" },
        { table: { head: ["Scope", "Utilité"], rows: [
          ["`storage:system:read`", "Lire les événements de facturation (`dt.system.events`)"],
          ["`storage:bucket-definitions:read`, `storage:buckets:read`", "Rétention configurée des buckets de logs"],
          ["`storage:logs:read`, `storage:spans:read`, `storage:metrics:read`, `storage:events:read`", "Mesurer le volume scanné par les tuiles de dashboard"],
          ["`document:documents:read`", "Lister les dashboards et lire leurs tuiles"],
          ["`app-settings:objects:read`, `app-settings:objects:write`", "Lire / enregistrer les tarifs d'équipe"],
          ["`environment-api:credentials:read`", "Lire le client OAuth dans le coffre (côté serveur uniquement)"],
        ] } },
        { p: "**Accès à la rate card (une fois par tenant)**" },
        { ul: [
          "**Client OAuth du compte** : Account Management > Identity & access management > OAuth clients. Scope **`account-uac-read`**, permission **`account-viewer`**. Noter l'identifiant, le secret (affiché une seule fois) et l'**UUID du compte**.",
          "**Coffre d'identifiants** (app Credential vault) : créer une entrée de type **Username/Password** (identifiant client / secret client) avec la portée **APP_ENGINE**. Noter son ID `CREDENTIALS_VAULT-…`.",
          "**Appels sortants** : autoriser `sso.dynatrace.com` et `api.dynatrace.com` (réglage `builtin:dt-javascript-runtime.allowed-outbound-connections`).",
          "Dans l'app : *Paramètres*, étapes 1 à 3.",
        ] },
      ],
    },
    {
      title: "5. Données conservées et sécurité",
      blocks: [
        { ul: [
          "**Secret OAuth** : uniquement dans le coffre d'identifiants. Il est lu par une fonction côté serveur et n'est jamais envoyé au navigateur ni inclus dans un message d'erreur.",
          "**Navigateur** (`localStorage`) : `rates.v1` (tarifs et leur origine), `rc.acct` et `rc.vault` (UUID du compte et ID du coffre, non secrets), `lang` (langue).",
          "**Réglages de l'app** (schéma `team-rates`) : tarifs partagés par tous les utilisateurs. Lecture pour tous, écriture réservée à l'utilisateur qui les a enregistrés en premier et aux admins.",
          "Aucune donnée n'est envoyée à un service externe autre que `sso.dynatrace.com` et `api.dynatrace.com` (récupération de la rate card).",
        ] },
      ],
    },
    {
      title: "6. Dépannage",
      blocks: [
        { table: { head: ["Message", "Cause probable"], rows: [
          ["*L'UUID du compte / l'ID du coffre n'est pas valide*", "Format incorrect ; le bouton reste grisé."],
          ["*Aucune entrée du coffre avec cet ID*", "L'ID n'existe pas (faute de frappe). Le copier depuis l'app Credential vault."],
          ["*L'entrée du coffre n'est pas lisible par cette app*", "La portée de l'entrée n'est pas `APP_ENGINE`."],
          ["*L'entrée du coffre doit être de type Username/Password*", "Mauvais type d'entrée."],
          ["*La demande de jeton OAuth a échoué (HTTP …)*", "Identifiant/secret incorrects dans le coffre, ou UUID du compte incorrect."],
          ["*L'appel à l'API des rate cards a échoué (HTTP 401/403)*", "Il manque la permission `account-viewer` au client OAuth, ou le jeton ne correspond pas au compte."],
          ["Échec sans détail / `fetch failed`", "`sso.dynatrace.com` ou `api.dynatrace.com` ne sont pas autorisés en appels sortants."],
          ["*Charger l'usage* : erreur de facturation", "Tenant non DPS, ou droit `storage:system:read` manquant."],
          ["Liste des dashboards vide", "Droit `document:documents:read` manquant."],
          ["Liste des tuiles d'un dashboard vide", "Le dashboard n'a pas de tuile de données avec une requête DQL."],
          ["Un tarif de l'import apparaît dans « Introuvable »", "Le nom de la capacité de la rate card diffère de celui attendu (ex. `Traces - Query`)."],
          ["Icône ou écran inchangé après un déploiement", "Cache du navigateur : Ctrl+F5."],
        ] } },
      ],
    },
  ],
};

export const DOCS: Record<"en" | "fr", Doc> = { en: EN, fr: FR };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Escape, then apply the tiny inline markup. */
export function inline(s: string): string {
  return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function blockHtml(b: Block): string {
  if ("p" in b) return `<p>${inline(b.p)}</p>`;
  if ("note" in b) return `<p class="doc-note">${inline(b.note)}</p>`;
  if ("code" in b) return `<pre>${esc(b.code)}</pre>`;
  if ("ul" in b) return `<ul>${b.ul.map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`;
  const { head, rows } = b.table;
  return `<table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

/** The body of the guide as an HTML string (title, version and sections). */
export function renderDocHtml(d: Doc): string {
  return `<h1>${inline(d.title)}</h1><p class="doc-sub">${inline(d.subtitle)} · v${d.version}</p>` +
    d.sections.map((s) => `<section><h2>${inline(s.title)}</h2>${s.blocks.map(blockHtml).join("")}</section>`).join("");
}
