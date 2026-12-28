# Guide de décision Design — Kolybri (M3 Expressive × Baloo 2)

Ce document est le **manuel complet de décision** pour ne plus jamais choisir un padding, une taille, un rayon, une couleur ou une animation « au feeling ».
Pour les valeurs brutes des tokens, voir [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) et [`src/themes/tokens.ts`](src/themes/tokens.ts).

---

## 1. Lois universelles (à appliquer avant tout choix)

1. **Grille spatiale `4 dp` (+ micro-grille optique `2 dp`)**
    - Toutes les marges, paddings, gaps et tailles structurelles sont multiples de `4` (`4, 8, 12, 16, 20, 24, 32, 48`).
    - `xxs: 2` est **strictement réservé** à deux cas : l'écart interne d'une paire soudée `titre + méta`, et le padding vertical d'une micro-pill.
2. **Loi de proximité (Gestalt)**
    - **Toujours** respecter : `gap interne < padding vertical ≤ padding horizontal < gap externe entre groupes`.
    - Exemple d'une carte de liste 2 lignes : `gap: 2` ≪ `paddingV: 12` < `paddingH: 16` < `sectionGap: 20`.
    - Si tu resserres un `padding`, tu ne dois **jamais** élargir le `gap` interne en même temps (sinon les textes « flottent »).
3. **Ratio `paddingH ≥ paddingV` sur les listes**
    - Carte/ligne de liste horizontale : format **rectangulaire** (`16h / 12v`).
    - Modale, hero card, écran vide ou carte à 1 seul bloc éditorial : format **carré** (`16 / 16` ou `20 / 20`).
4. **Compensation optique `Baloo 2`**
    - `Baloo 2` possède **`~2–3 px` de vide vertical interne** (ascendantes/descendantes hautes) et une hauteur d'x légèrement plus compacte que Roboto.
    - Conséquence : un `paddingVertical: 12` paraît visuellement comme `14–15` en Roboto, et un `16` paraît comme `18–19`.
    - Plancher de lisibilité absolu : **`11`** (`label.sm`). Ne jamais utiliser `10` ni `tabular-nums` (`tnum` rend mal en `Baloo 2`).
5. **Rayons concentriques**
    - Pour tout élément arrondi imbriqué dans un conteneur arrondi avec un padding uniforme :
      $$R_{\text{interne}} = \max(4,\; R_{\text{externe}} - \text{padding})$$
    - Ex. `councilBar` (`radius.card = 20`, `padding = 12`) → `councilIconWrap` = **`radius.sm = 8`** (`20 − 12 = 8`).
6. **Cibles tactiles indépendantes du visuel**
    - Tout élément cliquable doit offrir **`44×44 dp`** min (`touchTarget.min`), idéalement **`48 dp`** (`touchTarget.comfortable`) sur une ligne de liste.
    - Si le visuel est plus petit (bouton rond `40`, chip `32–36`, icône `24`), compenser avec `hitSlop`.
7. **Zéro « boîtes dans des boîtes »**
    - Maximum **1 niveau de carte** posé sur `colors.background.app`.
    - À l'intérieur d'une carte : utiliser du **vide**, des **filets (`StyleSheet.hairlineWidth`)**, ou des **tuiles détachées sœurs** (`radius.tile = 4` interne, `radius.card = 20` externe, `gap: 4`).
8. **Règle de hauteur dynamique**
    - Sur tout bloc contenant du texte, utiliser **`minHeight`**, jamais un `height` rigide (absorbe `fontScale` et les textes longs sans rogner).

---

## 2. Structure d'écran & layout global

| Élément                             | Valeur / Règle                                             | Justification                                                         |
| ----------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------- |
| Largeur de référence                | `BASE_WIDTH = 360`                                         | Parc Android standard (Samsung S/A). Scale borné `0.90 → 1.08`.       |
| Marge écran horizontale (`screenX`) | **`20`** (`16` si `width < 345`)                           | Respire sur `360–430`, évite d'écraser le contenu sur écran zoomé.    |
| Largeur max contenu                 | **`560`** (`<ContentFrame>`)                               | Évite les lignes interminables sur tablettes / pliables (`≥ 600 dp`). |
| Grille de colonnes                  | `4` mobile / `8` tablette (`gutter: 12` compact, `16` std) | Alignement cohérent des grilles multi-colonnes.                       |
| Header haut d'écran                 | `marginTop: 20`, `marginBottom: 24` (`heroGap`)            | Sépare clairement la navigation du contenu principal.                 |
| Espace bloc Hero ↔ Liste            | **`24`** (`heroGap`)                                       | Changement net de niveau de lecture.                                  |
| Espace entre 2 sections             | **`20`** (`sectionGap`)                                    | Plus grand que l'écart inter-cartes (`8`).                            |
| Espace bas de `ScrollView`          | **`32`** (`spacing.xl`)                                    | Évite que la dernière carte colle à la tab bar.                       |

---

## 3. Typographie — arbre de décision (15 styles officiels M3E)

Ne jamais inventer une taille intermédiaire (`13, 15, 17, 18, 20`) ni passer `size={...}` sur `<Text>`.

| Si l'élément est…                                         | Preset                           | Modifier                                 |
| --------------------------------------------------------- | -------------------------------- | ---------------------------------------- |
| Score principal d'une modale / écran de détail            | `display.sm` (36)                | `emphasized`                             |
| Grand titre d'écran plein cadre                           | `headline.lg` (32)               | `emphasized`                             |
| Moyenne / métrique Hero / titre de page                   | `headline.sm` (24)               | `emphasized`                             |
| Titre de modale, bottom sheet ou état vide                | `title.lg` (22)                  | `emphasized`                             |
| **Titre de matière signature**, moyenne/note de carte     | **`title.md` (16)**              | **`emphasized`**                         |
| Titre d'une ligne (note, devoir, message, réglage)        | `title.sm` (14)                  | `emphasized`                             |
| Texte long lisible (corps de message, consigne)           | `body.lg` (16) ou `body.md` (14) | —                                        |
| Texte secondaire (appréciation, description, commentaire) | `body.sm` (12)                   | —                                        |
| Méta compacte (prof, salle, date, nombre de notes)        | `body.sm` (12)                   | `color: secondary`                       |
| Bouton principal / secondaire / CTA                       | `label.lg` (14)                  | `emphasized`                             |
| Chip, filtre, onglet, pilule standard                     | `label.md` (12)                  | `emphasized` si actif                    |
| Micro-badge, tag (`SIM`, `Bonus`, `Option`), légende      | `label.sm` (11)                  | `emphasized` si tag                      |
| En-tête de groupe / section (eyebrow)                     | `title.sm` (14)                  | `emphasized uppercase`, `color: primary` |

**Règles de troncature** :

- Titre de matière / ligne de liste / méta de carte : `oneLine` (`numberOfLines={1}` + ellipsis).
- Titre de modale, consigne, appréciation, commentaire : **jamais** tronqué (retour à la ligne naturel).
- Contraste de taille minimum entre titre et méta d'une même carte : **`≥ 2–4 px`** (ex. `16 → 12` ou `14 → 11`).

---

## 4. Cartes & surfaces — choisir le bon gabarit

| Type de carte                                      | Padding (`H / V`) | `gap` interne | Rayon              | Hauteur cible       | Usage                           |
| -------------------------------------------------- | ----------------- | ------------- | ------------------ | ------------------- | ------------------------------- |
| **Hero stat compacte** (`Moyenne`, `Streak`)       | `16 / 12`         | `8`           | `16` (`card`)      | `minHeight: 56`     | 1 label + 1 valeur chiffrée     |
| **Carte de liste 1 ligne** (bilan, réglage simple) | `16 / 12`         | `12`          | `16` (`card`)      | `minHeight: 52`     | Icône + titre + action/chevron  |
| **Carte de liste 2 lignes** (matière, devoir, msg) | **`16 / 12`**     | **`2`**       | `16` (`card`)      | **`minHeight: 64`** | Titre + méta (+ valeur droite)  |
| **Carte riche 3+ lignes** (cours, devoir déplié)   | `16 / 16`         | `8`           | `16` (`card`)      | auto                | Titre + contenu + métas         |
| **Tuile interne détachée** (note dans matière)     | `16 / 12`         | `2`           | `4` (`tile`)       | `minHeight: 48`     | Liste groupée sous un header    |
| **Tuile basse / cap CTA** (`+ Simuler une note`)   | `16 / 12`         | `8`           | top `4` / bot `16` | `minHeight: 44`     | Clôture d'un groupe détaché     |
| **Bandeau info** (`Conseil de classe`)             | `12 / 12`         | `12`          | `16` (`card`)      | `~56`               | Icône concentrique `4` (`tile`) |
| **Carte modale / sheet**                           | `20 / 20`         | `12–16`       | `28` (`modal`)     | `maxH: 86–88%`      | Focus temporaire / formulaire   |

**Tuiles détachées (signature Kolybri)** :

- `gap` entre tuiles sœurs = **`4`** (`spacing.tileGap`).
- `gap` entre 2 cartes indépendantes (ex. 2 matières) = **`8`** (`spacing.cardGap`).
- Quand un header se déplie, ses coins bas s'animent de **`20 → 4`** pour « souder » optiquement le groupe.

---

## 5. Lignes de liste & séparateurs

- **Entre deux actions indépendantes / entités riches** (matières, cours, devoirs) → **cartes séparées** (`gap: 8`).
- **Entre éléments d'un même groupe déployé** (notes d'une matière, résultats liés) → **tuiles détachées** (`radius: 4`, `gap: 4`).
- **À l'intérieur d'une modale ou d'une fiche de détail** (métadonnées clé/valeur, compétences) → **lignes plates avec `borderBottomWidth: StyleSheet.hairlineWidth`** (jamais de sous-cartes grises !).
- **Alignement** :
    - Libellé à gauche (`flex: 1`, `minWidth: 0`), valeur/badge à droite (`flexShrink: 0`).
    - Toujours mettre `minWidth: 0` sur une colonne `flex: 1` contenant du texte `oneLine` (sinon Android fait déborder la ligne).

---

## 6. Boutons & actions

| Variante                | Fond                                  | Texte                 | Bordure                     | Usage                                        |
| ----------------------- | ------------------------------------- | --------------------- | --------------------------- | -------------------------------------------- |
| **Primary (filled)**    | `brand.primary`                       | `text.onBrand`        | aucune                      | **1 seule** action principale par vue/modale |
| **Tinted (tonal)**      | `withAlpha(brand/tone, tint.soft)`    | `brand/tone`          | optionnelle (`tint.border`) | Action secondaire importante (`+ Simuler`)   |
| **Secondary (neutral)** | `surface.muted`                       | `text.primary`        | aucune                      | Annuler, fermer secondaire                   |
| **Outline**             | `surface.default`                     | `brand` / `secondary` | `1px` `border.subtle`       | Choix neutre, filtre inactif                 |
| **Destructive (soft)**  | `withAlpha(state.warning, tint.soft)` | `state.warning`       | aucune                      | Supprimer (en mode édition uniquement)       |
| **Icon circle**         | `surface.default`                     | `brand` / `primary`   | aucune                      | Action header (`40×40` + `hitSlop: 4`)       |

- **Hauteur min** : **`44 dp`** (`touchTarget.min`) pour tous les boutons d'action, `paddingVertical: 12`, `borderRadius: 12` (`radius.input`) ou `pill` pour les actions courtes.
- **Footer de modale à 2 boutons** : `Annuler` (`flex: 1`, neutral) à gauche | Action principale (`flex: 1.4`, filled) à droite, `gap: 12`.
- **État désactivé** : `opacity: 0.45–0.55` + `disabled` + `accessibilityState={{ disabled: true }}`.
- **Feedback tactile** : `opacity: 0.72` (lignes/ghost), `0.85` (primary), ou spring `scale: 0.985` (grandes cartes).

---

## 7. Chips, pills & badges

| Type                           | Taille                       | Padding (`H / V`)           | Interaction                          | Exemple                              |
| ------------------------------ | ---------------------------- | --------------------------- | ------------------------------------ | ------------------------------------ |
| **Micro-tag** (`xs`)           | `label.sm` (11)              | `8 / 2`                     | Statique                             | `SIM`, `Bonus`, `Non sig.`           |
| **Badge / Pill statut** (`sm`) | `label.sm` (11)              | `8 / 4`                     | Statique                             | `Option`, `Clôturée`, `Streak 3`     |
| **Chip filtre / choix** (`md`) | `label.md` (12)              | `12 / 8`                    | Cliquable (`hitSlop: 4`, `minH: 36`) | `Toutes (4)`, `Écrit`, `Oral`, `/20` |
| **Pill moyenne**               | `title.md` (16) `emphasized` | `12 / 4`                    | Statique                             | `15,47` (`minWidth: 64`)             |
| **Badge compteur**             | `label.sm` (11) `emphasized` | `4 / 0` (`minW: 16, h: 16`) | Statique                             | Pastille simulées sur icône          |

- **Règle d'encombrement** : maximum **2 icônes de badge visibles** sur une ligne compacte, puis `+N`.
- **Sélection d'un chip** : `backgroundColor: withAlpha(tone, tint.medium)` + `borderColor: withAlpha(tone, tint.border)` + `accessibilityState={{ selected: true }}`.
- **Ne pas cumuler** fond teinté fort + bordure épaisse + ombre sur une petite pill.

---

## 8. Modales, sheets & écrans dédiés

- **Quand utiliser quoi ?**
    - **Modale centrée** (`AppModalCard`, `radius.modal = 28`, `maxWidth: 360`, `padding: 20`) : détail rapide, formulaire court (≤ 5 champs), confirmation.
    - **Bottom sheet** : sélection d'une option dans une liste moyenne, filtres rapides accessibles au pouce.
    - **Écran dédié (push)** : contenu long à parcourir, historique complet, navigation en profondeur (ex. `GradeDetailsScreen`).
- **Structure d'une modale** :
    - Backdrop : `colors.background.modal`, cliquable pour fermer.
    - Header épinglé (ne scrolle pas) : titre `title.lg emphasized` ou pill matière ; **pas de croix `X`** si un bouton `Fermer` existe en footer.
    - Body scrollable (`flexShrink: 1`, `showsVerticalScrollIndicator={false}`).
    - Footer épinglé (`borderTopWidth: 1` `border.subtle` si long contenu).
    - En mode **création** : aucune icône poubelle. En mode **édition** : poubelle soft (`32×32`, `hitSlop: 8`) en haut à droite.

---

## 9. Formulaires & champs de saisie

- **Input standard** : `minHeight: 44`, `borderRadius: 12` (`radius.input`), `paddingHorizontal: 16`, `paddingVertical: 12`, fond `surface.muted`, bordure `1px` `border.subtle` (passe à `state.warning` si invalide, `brand.primary` si focus).
- **Groupement** : `label.lg emphasized` + input = `gap: 8` (`fieldGroup`). Entre deux champs = `gap: 12–16`.
- **Clavier adapté obligatoire** : `decimal-pad` pour notes/coefs, `email-address` pour email, `returnKeyType="done"` sur le dernier champ.
- **Validation** : message inline `body.sm` `colors.state.warning` juste sous le formulaire (jamais une `Alert` bloquante à chaque frappe).
- **Éviter les modales imbriquées** : dans une modale de saisie, remplacer les dropdowns par des **chips inline** scrollables horizontalement.
- **Clavier mobile** : toujours encapsuler dans `<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}>` et `keyboardShouldPersistTaps="handled"`.

---

## 10. Icônes, illustrations & mascottes

- **4 tailles uniquement** (`iconSize`) :
    - `12` (`xs`) : icônes dans une méta ou micro-pill (prof, trombone, cadenas, petite flamme).
    - `16` (`sm`) : actions dans une carte, bouton `Simuler`, `Calendar`, icônes de badge détail.
    - `20` (`md`) : boutons circulaires de header, flamme Hero, tab bar.
    - `24` (`lg`) : grandes icônes d'en-tête ou d'écran vide.
- **Poids de trait (`strokeWidth`)** : `2.2` sur `12 px` (lisibilité), `2.0` standard sur `16–24 px`, `2.5` pour `+` ou emphase forte.
- **Mascottes / Empty / Error** : `220–260 px` centrées, accompagnées d'un `title.lg emphasized` + `body.md` secondaire + **1** bouton `Réessayer` si erreur.
- **Lottie décorative** : ne jamais rogner les calques (`overflow: "visible"` si besoin), dimensionnée avec `ms(...)`.

---

## 11. Couleur, élévation & états visuels

- **Règle 60–30–10** :
    - `~60 %` fond `colors.background.app`.
    - `~30 %` surfaces `colors.surface.default` / `surface.muted`.
    - `~10 %` accents (`brand.primary`, couleurs matières, `state.streak`, `state.success`, `state.warning`).
- **Élévation** :
    - En priorité par **luminance de surface** (`background.app` → `surface.default` → `surface.raised`).
    - Les **ombres (`boxShadow`)** sont réservées aux éléments **flottants au-dessus du flux** (modales, menus, toast). Jamais d'ombre lourde sur une carte de liste normale.
- **Teintes / alpha** : uniquement via `getTintAlpha(isDark)` :
    - `stateLayer` (`0.06 / 0.10`) : state layer M3E au press (`onSurface` par défaut, `onBrand` sur bouton plein).
    - `soft` (`0.12 / 0.18`) : fonds de pills, badges, icônes douces, lignes simulées.
    - `medium` (`0.16 / 0.24`) : chip/onglet sélectionné.
    - `border` (`0.28 / 0.40`) : bordure teintée ou CTA en pointillés.
    - `track` (`0.16`) & `band` (`0.28 / 0.36`) : barres de plage / progression.
- **Couleurs des matières** : affichées telles quelles (aucune altération automatique de contraste).
- **Palette d'état** : positif/succès = `state.success` · erreur/danger/alerte = `state.warning` · streak = `state.streak` + `state.streakText` · action/neutre actif = `brand.primary`.

---

## 12. Visualisation de données & métriques

- **Formatage FR** : virgule décimale (`15,47`), 2 décimales pour les moyennes/notes, `"auto"` pour les coefficients (`1`, `1,5`, `2`) et barèmes (`/20`, `/10`).
- **Ne pas répéter `/20`** dans une liste dense (afficher le dénominateur **uniquement** si `outOf !== 20`).
- **Delta / évolution** : préfixe explicite (`+1,17`, `−0,40` ou `→ 15,82`), couleur sémantique (`success` ≥ 0, `warning` < 0).
- **Barre de plage (`RangeBar`)** : toujours accompagner les repères actifs d'une **légende compacte** (`label.sm`) et afficher `Min / Classe / Max` en dessous.
- **Dates de calcul / infos passives** : en pied de page discret (`label.sm`, `opacity: 0.72`), jamais en bandeau intrusif.

---

## 13. Motion & haptique

- **Principe M3E** :
    - **Spatial** (mouvement, taille, press) → `spring` avec très léger rebond (`motion.spring.spatial` / `spatialSettle`).
    - **Effect** (opacité, couleur, fade) → courbe bezier **sans rebond** (`motion.effect.enter` / `exit`).
- **Durées** :
    - Micro-interaction / fade : **`120 ms`** (`motion.duration.fast`).
    - Apparition tuile / redimensionnement : **`190–220 ms`** (`motion.duration.normal`).
    - Accordéon ouverture : **`320 ms`** (plus lent = accueillant) / fermeture : **`230 ms`** (plus rapide = réactif).
- **Stagger (cascade)** : `offset: 24 ms`, `step: 28 ms`, **plafonné à 10 éléments** (une liste longue ne doit jamais traîner).
- **Mouvement réduit** : **toujours** vérifier `useReducedMotion()` (`StaggerTile`, `Skeleton`, accordéons, fades).
- **Feedback tactile (obligatoire sur tout contrôle interactif)** : utiliser **`<ExpressivePressable variant="card | button | chip | icon">`** (jamais de `Pressable` nu sans feedback).
    - `card` : `scale: 0.985`, ripple, haptique `light` (sans morph de rayon).
    - `button` : `scale: 0.96`, morph `12 → 20` (ou `radiusMorph={false}` sur cap de groupe), ripple, haptique `light`.
    - `chip` : `scale: 0.94`, morph pill → squircle (`18 → 8`), ripple, haptique `selection`.
    - `icon` : `scale: 0.90`, morph cercle → carré arrondi (`20 → 12`), ripple, haptique `light`.
- **Haptique** :
    - `light` : boutons, cartes, actions.
    - `selection` : chips, filtres, choix.
    - `medium` : suppression / action destructive confirmée.
    - `success` : création / sauvegarde réussie.

---

## 14. Responsive & multi-téléphones

- **Toujours** lire la largeur avec `useResponsive()` (jamais `Dimensions.get()` statique ni `globals.js`).
- **3 breakpoints de contrôle** :
    - Compact **`< 345 dp`** (petit Android / gros zoom OS) : `screenX: 16`, layouts horizontaux serrés autorisés à rétrécir (`flexShrink: 1`).
    - Standard **`360–411 dp`** (Samsung S/A, iPhone 14/15/16) : `screenX: 20`.
    - Grand / Tablette **`≥ 600 dp`** : `<ContentFrame>` (`maxWidth: 560`).
- **Politique `fontScale`** : plafonnée automatiquement dans `Text.tsx` (`1.1` sur `display/label.md/label.sm`, `1.15` sur le reste) — ne jamais ajouter `maxFontSizeMultiplier` à la main dans un écran.
- **Test rapide** : vérifier visuellement en `360 dp` (référence) + vérifier qu'aucun texte ne déborde si `isCompact` ou si le titre est très long.

---

## 15. Accessibilité & états système

- **4 états obligatoires par écran de données** :
    1. `loading` (premier chargement sans cache) → `<Skeleton>` reprenant la silhouette réelle (pas de spinner plein écran).
    2. `error` → mascotte + titre + raison + bouton `Réessayer`.
    3. `empty` → mascotte + message court + pull-to-refresh.
    4. `content` → données réelles (+ `RefreshControl`).
- **Attributs A11y minimums** :
    - `accessibilityRole="button"` sur chaque `Pressable`.
    - `accessibilityLabel` descriptif sur les boutons icône seule, lignes résumées et éléments complexes.
    - `accessibilityState={{ expanded, selected, disabled }}` dès qu'un contrôle change d'état.
    - `accessibilityElementsHidden` sur les skeletons décoratifs.

---

## 16. Checklist avant de valider un écran reworké

- [ ] Aucun preset hérité (`heading.*`, `cardTitle.*`, `metric.*`, `control.*`, `badge.*`, `meta.*`, `label2`, `caption`).
- [ ] Aucun `size={...}` ni `maxFontSizeMultiplier` sur `<Text>`.
- [ ] Aucun `tabular` (non souhaité avec `Baloo 2`).
- [ ] Espacements sur `spacing.*` (`4 dp` + `xxs: 2` uniquement pour paire titre/méta ou micro-pill).
- [ ] Cartes de liste 2 lignes en **`16h / 12v`**, `gap: 2`, `radius.card = 20`.
- [ ] Rayons uniquement sur `radius.*` (avec règle concentrique `R_in = R_out − padding`).
- [ ] Icônes uniquement sur `iconSize` (`12 / 16 / 20 / 24`).
- [ ] Opacités `withAlpha` uniquement via `getTintAlpha(isDark)`.
- [ ] `hitSlop` / `minHeight: 44–48` et `accessibility*` sur chaque action.
- [ ] Tous les contrôles interactifs utilisent `<ExpressivePressable>` (zéro `Pressable` nu sans feedback).
- [ ] `useReducedMotion()` respecté sur les animations + `npx tsc --noEmit` à **`0` erreur**.
