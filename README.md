# Metrics, Logs, Traces Prediction

Application Dynatrace (AppEngine) qui répond aux questions de coût des clients **Dynatrace SaaS / Grail** (Dynatrace Platform Subscription, DPS) :

- *Si j'augmente ma rétention de logs, combien ça va me coûter ?*
- *Si j'ingère 5 Go de logs en plus, combien ça va me coûter ?*
- *Si je requête 30 fois ce dashboard, combien ça va me coûter ?*

Elle couvre les **métriques, les logs et les traces** : coût actuel (déduit des événements de facturation du tenant) et coût prédit après les changements saisis. L'interface est disponible en **français et en anglais** (bouton FR | EN).

> Les coûts sont des **estimations** calculées à partir des événements de facturation et des tarifs utilisés. Ce n'est pas une facture. Pour les chiffres contractuels : *Account Management > Subscription*.

- Identifiant de l'app : `my.grail.log.cost.predictor`
- Version documentée : 0.9.1

---

## 1. Utiliser l'app

À l'ouverture, trois étapes guident l'utilisateur.

| Étape | Action | Résultat |
|---|---|---|
| **1. Charger l'usage actuel** (obligatoire) | Bouton *Charger mon usage actuel* | Lit les événements de facturation des 7 derniers jours complets et les réglages des buckets de logs. Sans cela, il n'y a pas de coût actuel et les scénarios partent de zéro. |
| **2. Vérifier la grille tarifaire** | Bouton *Définir mes tarifs* (ouvre **Paramètres**) | Remplace les tarifs catalogue par ceux du contrat. L'étape passe au vert quand des tarifs de contrat sont utilisés. |
| **3. Saisir les scénarios et lire la vue d'ensemble** | Onglets Métriques, Logs, Traces, Dashboards, puis *Ouvrir la vue d'ensemble* | Chaque changement saisi s'ajoute à la prédiction. |

### Les onglets

| Onglet | Contenu |
|---|---|
| **Vue d'ensemble** | Tuiles *Coût actuel / mois*, *Coût prédit / mois* et *Variation par mois* (avec le montant annuel dessous). Tableau par capacité (ingestion, rétention, requêtes) avec usage actuel, coût actuel, variation et coût prédit, un **sous-total par signal** et un total. |
| **Métriques** | Ingestion supplémentaire (millions de data points/jour) et augmentation de rétention. Pas de coût de requête : les requêtes sur les métriques ne sont pas facturées. |
| **Logs** | Ingestion supplémentaire (avec choix du bucket cible), augmentation de rétention **par bucket**, requêtes supplémentaires. |
| **Traces** | Ingestion supplémentaire, augmentation de rétention, requêtes supplémentaires. |
| **Dashboards** | Choix d'un dashboard existant, nombre d'exécutions par mois, mesure du volume scanné par ses tuiles. Section **Avancé** : DQL de chaque tuile modifiable, type de données facturé, volume scanné saisissable, mesure tuile par tuile. |
| **Grille tarifaire** | Les tarifs utilisés (métriques, logs, traces), modifiables ; *Revenir aux tarifs catalogue* ; *Enregistrer comme tarifs d'équipe*. |
| **Documentation** (bouton en haut à droite) | Ce guide en FR/EN, avec bouton *Télécharger en PDF* (boîte d'impression → Enregistrer en PDF). |
| **Paramètres** | Accès à la rate card en trois étapes : 1. saisir l'UUID du compte et l'ID du coffre, 2. tester la connexion, 3. récupérer la rate card. Import manuel du JSON en alternative. |

Tous les scénarios restent saisis d'un onglet à l'autre : ils alimentent la vue d'ensemble en continu. Les valeurs de départ des scénarios sont à **0**.

---

## 2. Comment les coûts sont calculés

Tous les montants mensuels utilisent **30,4375 jours par mois**. Le coût annuel est le coût mensuel × 12 (pas de saisonnalité).

### Coût actuel

Moyennes par jour sur les derniers jours complets (UTC), lues dans `dt.system.events` (`event.kind == "BILLING_USAGE_EVENT"`, dédoublonné sur `event.id`, avec marge de 2 h pour le délai d'émission) :

| Signal | Ingestion | Rétention | Requêtes |
|---|---|---|---|
| Logs | `Log Management & Analytics - Ingest & Process` (`billed_bytes`) | `… - Retain` et `… - Retain with Included Queries` | `… - Query` |
| Métriques | `Metrics - Ingest & Process` (`data_points`) | `Metrics - Retain` | non facturé |
| Traces | `Traces - Ingest & Process` (`ingested_bytes`) | `Traces - Retain` | `Traces - Query` |

Les événements de rétention sont **horaires** : le volume moyen stocké vaut *(somme d'une journée) ÷ 24 GiB*, et non la somme brute.

### Scénarios

- **Rétention** (logs, par bucket) : volume stocké = ingestion/jour × jours ; surcoût mensuel = ingestion/jour × (nouveaux jours − jours actuels) × tarif Retain × 30,4375. Atteint progressivement : l'app indique après combien de mois.
- **Rétention** (métriques, traces) : le volume stocké évolue linéairement avec la rétention.
- **Ingestion supplémentaire** : coût d'ingestion + coût de rétention de ces données pendant N jours ; ramené au mois si le volume se répète. Pour les métriques, la taille conservée par data point est **déduite de la facturation du client**.
- **Requêtes** : Go scannés × nombre d'exécutions × tarif Query. Le coût dépend du volume **scanné**, pas du nombre d'enregistrements renvoyés.
- **Dashboard** : chaque tuile est exécutée une fois pour lire `scannedBytes` ; coût = somme des tuiles × exécutions par mois. Le type de données d'une tuile est détecté sur sa DQL : `fetch logs` → tarif logs, `fetch spans` → tarif traces, `timeseries` → non facturé, autre → tarif logs (approximation). Le volume déjà facturé au dashboard sur 30 jours est affiché à titre indicatif.

### Tarifs

Trois sources, par ordre de priorité : **tarifs d'équipe** (réglages de l'app), copie dans le navigateur, **tarifs catalogue** par défaut.

Tarifs catalogue par défaut (USD, valeurs publiques indicatives à remplacer par celles du contrat) : logs 0,20 $/GiB d'ingestion, 0,0007 $/GiB-jour de rétention, 0,0035 $/GiB scanné ; métriques 0,0000015 $/data point ; traces 0,20 $/GiB, 0,0007 $/GiB-jour, 0,0035 $/GiB scanné.

---

## 3. Limites connues

- **Volume inclus** : l'ingestion des métriques et des traces est affichée **avant déduction du volume inclus** avec la supervision des hôtes. Le coût actuel réel peut être plus bas.
- **Périmètre** : événements (bizevents…), supervision des hôtes, RUM, Synthetic et autres capacités ne sont pas couverts. Une tuile de dashboard sur d'autres données est chiffrée au tarif des logs.
- **Rétention déduite** : si les réglages des buckets ne sont pas lisibles, la rétention actuelle est déduite du volume Retain facturé ; c'est une estimation.
- **Ventilation par bucket** : elle utilise `usage.bucket` des événements d'ingestion quand il est présent ; sinon le volume est déduit (volume Retain ÷ rétention du bucket), et le reste est attribué à `default_logs`.
- **Dashboards avec variables** (`$Var`) : la variable doit être remplacée par une valeur dans la DQL avant la mesure.
- **Mesure** : « Mesurer » exécute réellement les requêtes, qui sont **facturées** comme n'importe quelle requête.
- **Rate card** : la carte valide aujourd'hui est utilisée (sinon la plus récente). Après un renouvellement de contrat, refaire la récupération et *Enregistrer comme tarifs d'équipe*.

---

## 4. Installation et déploiement

### Prérequis

- Un tenant **Dynatrace SaaS** sous **DPS** (Grail). Sur une licence classique, il n'y a pas d'événements de facturation.
- Node.js et npm (`dt-app` recommande Node 26 ; Node 24 fonctionne avec un avertissement).
- Droits pour installer des apps sur le tenant.

### Commandes

```bash
npm install
# renseigner environmentUrl dans app.config.json (https://<tenant>.apps.dynatrace.com)
npm run typecheck && npm test
npm start          # mode développement
npx dt-app deploy  # build + installation sur le tenant
```

> Le tenant **refuse de réinstaller une même version avec un contenu différent** : incrémenter `app.version` (dans `app.config.json` et `package.json`) à chaque déploiement. Un changement du schéma de réglages demande aussi un nouveau `version` dans `src/settings/schemas/team-rates.schema.json`.

### Droits (scopes) de l'app

Déclarés dans `app.config.json`, à accepter au premier lancement.

| Scope | Utilité |
|---|---|
| `storage:system:read` | Lire les événements de facturation (`dt.system.events`) |
| `storage:bucket-definitions:read`, `storage:buckets:read` | Rétention configurée des buckets de logs |
| `storage:logs:read`, `storage:spans:read`, `storage:metrics:read`, `storage:events:read` | Mesurer le volume scanné par les tuiles de dashboard |
| `document:documents:read` | Lister les dashboards et lire leurs tuiles |
| `app-settings:objects:read`, `app-settings:objects:write` | Lire / enregistrer les tarifs d'équipe |
| `environment-api:credentials:read` | Lire le client OAuth dans le coffre (côté serveur uniquement) |

Les utilisateurs de l'app doivent aussi avoir ces droits dans leur propre rôle Dynatrace.

### Accès à la rate card (une fois par tenant)

1. **Client OAuth du compte** : *Account Management > Identity & access management > OAuth clients*. Scope **`account-uac-read`**, permission **`account-viewer`**. Noter l'identifiant, le secret (affiché une seule fois) et l'**UUID du compte**.
2. **Coffre d'identifiants** (app *Credential vault*) : créer une entrée de type **Username/Password** (identifiant client / secret client) avec la portée **APP_ENGINE**. Noter son ID `CREDENTIALS_VAULT-…`.
3. **Appels sortants** : autoriser `sso.dynatrace.com` et `api.dynatrace.com` (réglage `builtin:dt-javascript-runtime.allowed-outbound-connections`).
4. Dans l'app : *Paramètres*, étapes 1 à 3.

---

## 5. Données conservées et sécurité

- **Secret OAuth** : uniquement dans le coffre d'identifiants. Il est lu par la fonction serveur [`rate-card.function.ts`](src/api/rate-card.function.ts) et n'est jamais envoyé au navigateur ni inclus dans un message d'erreur.
- **Navigateur** (`localStorage`) : `rates.v1` (tarifs et leur origine), `rc.acct` et `rc.vault` (UUID du compte et ID du coffre, non secrets), `lang` (langue).
- **Réglages de l'app** (schéma `team-rates`) : tarifs partagés par tous les utilisateurs. Lecture pour tous, écriture réservée à l'utilisateur qui les a enregistrés en premier et aux admins.
- Aucune donnée n'est envoyée à un service externe autre que `sso.dynatrace.com` et `api.dynatrace.com` (récupération de la rate card).

---

## 6. Dépannage

| Message | Cause probable |
|---|---|
| *L'UUID du compte / l'ID du coffre n'est pas valide* | Format incorrect ; le bouton reste grisé. |
| *Aucune entrée du coffre … avec cet ID* | L'ID n'existe pas (faute de frappe). Copier l'ID depuis l'app Credential vault. |
| *L'entrée du coffre n'est pas lisible par cette app* | La portée de l'entrée n'est pas `APP_ENGINE`. |
| *L'entrée du coffre doit être de type Username/Password* | Mauvais type d'entrée. |
| *La demande de jeton OAuth a échoué (HTTP …)* | Identifiant/secret incorrects dans le coffre, ou UUID du compte incorrect. |
| *L'appel à l'API des rate cards a échoué (HTTP 401/403)* | Il manque la permission `account-viewer` au client OAuth, ou le jeton ne correspond pas au compte. |
| Échec sans détail / `fetch failed` | `sso.dynatrace.com` ou `api.dynatrace.com` ne sont pas autorisés en appels sortants. |
| *Load usage* : erreur de facturation | Tenant non DPS, ou droit `storage:system:read` manquant. |
| La liste des dashboards est vide | Droit `document:documents:read` manquant. |
| La liste des tuiles d'un dashboard est vide | Le dashboard n'a pas de tuile de données avec une requête DQL. |
| Un tarif de l'import apparaît dans « Introuvable » | Le nom de la capacité de la rate card diffère de celui attendu (ex. `Traces - Query`). |
| Icône ou écran qui ne change pas après un déploiement | Cache du navigateur : Ctrl+F5. |

La fonction de récupération peut aussi être appelée en ligne de commande (`dtctl exec function my.grail.log.cost.predictor/rate-card …`), mais avec les droits de la session `dtctl` et non ceux de l'app : la lecture du coffre y est refusée.

---

## 7. Développement

### Structure

```
app.config.json                 Manifeste (id, nom, version, scopes, icône)
assets/icon.svg                 Icône de l'app
src/api/rate-card.function.ts   Fonction serveur : coffre → jeton OAuth → API rate cards (+ mode test)
src/api/vault-error.ts          Classification des erreurs du coffre
src/settings/schemas/           Schéma des réglages (tarifs d'équipe)
src/ui/main.tsx                 Point d'entrée
src/ui/app/App.tsx              État global, étapes, onglets
src/ui/app/tabs/                Un composant par onglet (Overview, Logs, SignalTab, Dashboard, Rates, Settings…)
src/ui/app/lib/pricing.ts       Modèle de coûts et tarifs par défaut
src/ui/app/lib/signals.ts       Usage actuel par signal, conversion des événements de facturation
src/ui/app/lib/usage.ts         Requêtes DQL de facturation
src/ui/app/lib/split.ts         Ventilation de l'ingestion par bucket
src/ui/app/lib/ratecard.ts      Lecture et mapping de la rate card
src/ui/app/lib/tiles.ts         Détection du type de données d'une tuile
src/ui/app/lib/dashboards.ts    Liste / lecture des dashboards (SDK document)
src/ui/app/lib/fr.ts            Traductions françaises
```

La logique de calcul est dans des modules **purs** (sans SDK), testables sous Node ; les appels réseau sont isolés dans des modules séparés.

### Tests

`npm test` (24 tests) couvre : formules de coût, conversion des événements de facturation (division par 24 de la rétention), ventilation par bucket, mapping de la rate card, détection des tuiles, validation des identifiants, classification des erreurs du coffre, et **la traduction** (échoue si un texte de l'interface n'a pas d'équivalent français, ou si les `{variables}` diffèrent).

### Documentation (PDF)

Le guide vit dans [`docs.ts`](src/ui/app/lib/docs.ts) (FR + EN) : il alimente la page de l'app et les PDF partageables. `npm run docs` régénère `docs/guide.fr.pdf` et `docs/guide.en.pdf` (nécessite Google Chrome). Modifier le texte à un seul endroit ; un test vérifie que FR et EN ont la même structure.

### Ajouter un texte ou une langue

Les textes de l'interface s'écrivent `t("Texte anglais")` ; l'anglais est la clé. Ajouter la traduction dans [`fr.ts`](src/ui/app/lib/fr.ts), sinon `npm test` échoue. Les variables s'écrivent `{n}` : `t("{n} GiB", { n: 5 })`. Les messages d'erreur techniques venant de Dynatrace restent en anglais.

### Points à valider sur un tenant réel

Ces comportements reposent sur la documentation et n'ont pas tous été observés en production :
- présence de `usage.bucket` sur les événements d'ingestion (sinon : repli décrit plus haut) ;
- lecture des tuiles de dashboards (champ `query` des tuiles de type `data`) et attribution du volume déjà facturé à un dashboard (via `client.source`) ;
- réponse de l'API des buckets (`/platform/storage/management/v1/bucket-definitions`).

---

## 8. Licence

Apache License 2.0, voir [LICENSE](LICENSE) et [NOTICE](NOTICE) (Frederic Gilier, Dynatrace). Le logiciel est fourni « en l'état », sans garantie ; les coûts affichés sont des estimations.
