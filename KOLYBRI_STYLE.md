# Guide de style complet — Kolybri

**Référence unique du design system Material 3 Expressive (M3E) × `Baloo 2` de Kolybri.**  
Toutes les valeurs de ce document sont extraites directement du code source au commit `3a99b7c` :
- Tokens & typographie : [`src/themes/tokens.ts`](src/themes/tokens.ts)
- Thèmes clair / sombre : [`src/themes/light.ts`](src/themes/light.ts), [`src/themes/dark.ts`](src/themes/dark.ts)
- Couleurs & génération matières : [`src/themes/color.ts`](src/themes/color.ts)
- Responsive : [`src/themes/responsive.ts`](src/themes/responsive.ts)
- Thème React Navigation : [`src/themes/navigation.ts`](src/themes/navigation.ts)
- Primitives UI : [`src/components/ui/`](src/components/ui/index.ts), [`src/components/core/Text.tsx`](src/components/core/Text.tsx)

> **Règle de nommage** : l'application s'appelle toujours **Kolybri** (ne jamais écrire « EDP » dans l'interface ou la doc produit).

---

## 1. Philosophie & principes fondateurs

1. **Material 3 Expressive × `Baloo 2`** : interface chaleureuse, ronde, hiérarchisée, animée par des ressorts calibrés, sans surcharge visuelle.
2. **Règle 60-30-10** :
   - **60 %** : fond d'écran (`colors.background.app`).
   - **30 %** : surfaces neutres (`colors.surface.default`, `surface.muted`, `surface.raised`).
   - **10 %** : couleur d'accent (`colors.brand.primary`, ou états sémantiques `state.warning` / `state.success` / `state.streak`).
3. **Zéro « AI slop » & sobriété** :
   - Pas de badges icônes ronds centrés décoratifs dans les modales.
   - Pas de bordures épaisses (`borderWidth: 2`) tout autour des cartes déjà teintées.
   - Les **bordures pointillées (`1.5 px`, `borderStyle: "dashed"`)** sont strictement réservées aux éléments **simulés ou personnalisés** (`SIM`, `PERSO`).
   - Pas de lignes séparatrices inutiles au-dessus des footers de modale.
4. **Cohérence inter-écrans** : un titre de carte (nom de matière, expéditeur de message, libellé de réglage) garde **le même poids et la même taille** d'un écran à l'autre.

---

## 2. Couleurs & thèmes (Light / Dark)

### 2.1 Tokens de couleur exacts

| Token | Mode clair (`light.ts`) | Mode sombre (`dark.ts`) | Usage |
| :--- | :--- | :--- | :--- |
| `background.app` | `hsl(213, 74%, 94%)` | `hsl(213, 28%, 7%)` | Fond de tous les écrans, headers et tab bar |
| `background.modal` | `hsla(213, 74%, 96%, .55)` | `hsla(213, 35%, 3%, 0.72)` | Backdrop des modales (`AppModalCard`) |
| `surface.default` | `hsl(0, 0%, 100%)` | `hsl(213, 16%, 13%)` | Cartes, modales, lignes de liste, boutons ronds de header |
| `surface.raised` | `hsl(212, 100%, 91%)` | `hsl(213, 22%, 22%)` | Conteneur mis en avant (`ActiveCourseCard`, toasts) |
| `surface.muted` | `hsl(213, 50%, 97%)` | `hsl(213, 14%, 17%)` | Zones calmes internes : inputs, skeletons, boutons secondaires, cours annulés/dispensés |
| `text.primary` | `hsl(0, 0%, 0%)` | `hsl(213, 20%, 94%)` | Texte principal, titres, en-têtes de section |
| `text.secondary` | `hsl(0, 0%, 40%)` | `hsl(0, 0%, 65%)` | Méta, descriptions, timestamps, placeholders |
| `text.raised` | `hsl(0, 0%, 70%)` | `hsl(0, 0%, 40%)` | Traits/icônes inactifs plus discrets que `secondary` |
| `text.onBrand` | `hsl(0, 0%, 100%)` | `hsl(0, 0%, 100%)` | Texte & icônes sur `brand.primary` ou badges pleins |
| `brand.primary` | `hsl(213, 85%, 54%)` | `hsl(213, 86%, 52%)` | Accent interactif principal : boutons pleins, focus, switches, badges clés |
| `brand.soft` | `hsl(213, 95%, 85%)` | `hsl(213, 45%, 22%)` | Fond doux d'accentuation |
| `brand.vivid` | `hsl(213, 89%, 72%)` | `hsl(213, 80%, 62%)` | Grandes surfaces / illustrations / ailes mascotte |
| `border.subtle` | `hsla(213, 62%, 58%, 0.2)` | `hsla(213, 25%, 80%, 0.1)` | Séparateurs fins, contours légers |
| `border.strong` | `hsl(213, 62%, 58%)` | `hsl(213, 45%, 45%)` | Contours interactifs (focus = `brand.primary`, erreur = `state.warning`) |
| `state.success` | `hsl(159, 76%, 42%)` | `hsl(159, 65%, 45%)` | Succès, progression complète (`100 %`) |
| `state.warning` | `hsl(7, 81%, 46%)` | `hsl(7, 78%, 52%)` | Erreurs, actions destructrices, cours annulés, déconnexion |
| `state.streak` | `#F28931` | `#F28931` | Base de teinte série positive (notes) |
| `state.streakText` | `#B85605` | `#F4BB86` | Texte/icône accessible associé à `streak` |

### 2.2 Tokens composants & logo

- **Tab bar** (`components.tabBar`) :
  - `background` : `colors.background.app`
  - `border` : `withAlpha(colors.brand.primary, 0.15)`
  - `active` : `colors.brand.primary`
  - `inactive` : `withAlpha(colors.brand.primary, 0.45)`
- **Barres de progression** (`components.progressBar`) :
  - `progress` : `colors.brand.primary` (ou `colors.state.success` à 100 %)
  - `track` : `colors.surface.default`
- **Ombres** (`getShadow(isDark)`) :
  - `color: "hsl(0, 0%, 0%)"`, `opacity: 0.3` (sombre) / `0.14` (clair).
  - Ombre de modale (`AppModalCard`) : `0 8px 24px hsla(0, 0%, 0%, 0.45 | 0.16)`.
- **Couche d'état pressé** (`getStateLayerColor(isDark)`) :
  - Sombre : `hsla(213, 45%, 88%, 0.11)`
  - Clair : `hsla(213, 40%, 26%, 0.07)`

### 2.3 Transparences sémantiques — `getTintAlpha(isDark)`

Ne jamais inventer d'opacités magiques `withAlpha(color, 0.14)` : utiliser `getTintAlpha(isDark)`.

| Clé | Clair | Sombre | Usage |
| :--- | :---: | :---: | :--- |
| `stateLayer` | `0.06` | `0.10` | État pressé / bouton désactivé |
| `soft` | `0.12` | `0.18` | Badges, pills, wraps d'icônes, cartes `SIM` / `PERSO`, erreurs inline |
| `medium` | `0.16` | `0.24` | Ligne ou tuile sélectionnée / mise en avant |
| `border` | `0.28` | `0.40` | Bordures teintées, contours pointillés `SIM` / `PERSO` |
| `track` | `0.16` | `0.16` | Piste neutre de jauge / range bar |
| `band` | `0.28` | `0.36` | Fond teinté des cours (`Timetable`) et bande de dispersion |

### 2.4 Couleurs des matières (`generateSubjectColor`)

Définie dans [`src/themes/color.ts`](src/themes/color.ts) :
- **Clair** : saturation `85%`, luminance cible `Y = 0.30` (clamp `L ∈ [55%, 62%]`).
- **Sombre** : saturation `80%`, luminance cible `Y = 0.35` (clamp `L ∈ [54%, 64%]`).
- Les couleurs de matière issues du store sont **affichées telles quelles** (pas de recalcul automatique de contraste sur le texte de matière).

---

## 3. Typographie (`Baloo 2` × 15 styles officiels M3E)

### 3.1 Polices embarquées (`FONT_FAMILIES`)

> **Important Android** : `fontWeight` est ignoré (ou déclenche un fallback système) avec une police personnalisée. Chaque graisse charge un fichier `.ttf` distinct via `resolveFontFamily(family, weight)`.

| Famille | Graisses disponibles | Usage |
| :--- | :--- | :--- |
| `baloo` *(défaut)* | `regular`, `medium`, `semibold`, `bold`, `extrabold` | **Toute l'interface** |
| `petrona` | `regular`, `medium`, `semibold`, `bold`, `extrabold` | **Uniquement** le prénom d'accueil sur `HomeScreen` *(retirée des sous-pages Settings)* |
| `luciole` | `Luciole-Regular` (ratio min `lineHeight` `1.35×`) | Option accessibilité |

### 3.2 Les 15 presets officiels M3E

Micro-calibrations pour `Baloo 2` :
1. `lineHeight` légèrement resserré (`~1.25–1.35×` vs `1.5×` Roboto) pour préserver la densité.
2. `letterSpacing` adouci car `Baloo 2` est plus large et arrondie.
3. Plancher absolu : **`11 dp`** (`label.sm`).

| Preset | `fontSize` | `lineHeight` | Normal | `emphasized` | `letterSpacing` | `maxFontScale` |
| :--- | :---: | :---: | :--- | :--- | :---: | :---: |
| `display.lg` | 57 | 64 | `regular` | `bold` | `-0.25` | `1.1` |
| `display.md` | 45 | 52 | `regular` | `bold` | `0` | `1.1` |
| `display.sm` | 36 | 44 | `regular` | `bold` | `0` | `1.1` |
| `headline.lg` | 32 | 40 | `regular` | `bold` | `0` | `1.1` |
| `headline.md` | 28 | 35 | `regular` | `bold` | `0` | `1.15` |
| `headline.sm` | 24 | 30 | `regular` | `bold` | `0` | `1.15` |
| `title.lg` | 22 | 28 | `regular` | `bold` | `0` | `1.15` |
| `title.md` | 16 | 21 | `medium` | `bold` | `0.1` | `1.15` |
| `title.sm` | 14 | 18 | `medium` | `bold` | `0.05` | `1.15` |
| `body.lg` | 16 | 22 | `medium` | `semibold` | — | *(défaut)* |
| `body.md` | 14 | 20 | `medium` | `semibold` | — | *(défaut)* |
| `body.sm` | 12 | 16 | `medium` | `semibold` | — | *(défaut)* |
| `label.lg` | 14 | 18 | `medium` | `bold` | `0.05` | `1.15` |
| `label.md` | 12 | 16 | `medium` | `bold` | `0.15` | `1.1` |
| `label.sm` | 11 | 14 | `medium` | `bold` | `0.2` | `1.1` |

### 3.3 Règles d'utilisation de `<Text>`

- **Interdit** : `size={...}`, `weight="semibold"` manuel (rester strictement sur normal vs `emphasized`), `maxFontSizeMultiplier` manuel, `tabular-nums`, presets legacy (`heading.*`, `cardTitle.*`, `metric.*`, `control.*`, `badge.*`, `meta.*`, `label2`, `caption`).
- **`uppercase`** : n'ajoute le tracking eyebrow `+0.6` **que** sur les petits presets (`fontSize <= 12`, soit `label.sm` / `label.md`). Les `title.*` / `headline.*` gardent leur tracking natif.
- **`includeFontPadding: false`** est appliqué partout dans `<Text>`. **Exception Android** : sur les `<TextInput>` en `Baloo 2`, passer `includeFontPadding: true` + `textAlignVertical: "center"` pour aligner le curseur, le texte tapé et le placeholder.

### 3.4 Hiérarchie typographique unifiée dans toute l'app

| Rôle UI | Preset exact | Couleur | Notes |
| :--- | :--- | :--- | :--- |
| Titre principal d'écran (`Paramètres`, sous-pages, `Confidentialité`, `Détail de la note`) | `headline.sm emphasized` | `text.primary` | `24/30 bold` |
| En-tête de section / eyebrow (`ENSEIGNEMENTS`, `PARAMÈTRES DE COMPTE`, dates `HomeworksPreview`, `Boîte de réception`) | `title.sm emphasized uppercase` | `text.primary` | `paddingHorizontal: spacing.sm (8)`, `gap: spacing.tileGap (4)` vers les cartes *(exception `EN COURS` / `DERNIER COURS` : `brand.primary`)* |
| Titre de carte (matières, expéditeurs, moyenne générale preview) | `title.md emphasized` | `text.primary` ou couleur matière (`<SubjectTitle>`) | `16/21 bold` |
| Libellé de ligne `Section` (Settings) | `title.md` *(calme, non gras)* | `text.primary` | Lisible et apaisé |
| Texte secondaire / méta / sous-titre / aperçu | `body.sm` | `text.secondary` | `12/16` |
| Bouton principal / onglet / chip | `label.lg emphasized` | `text.onBrand` / `brand.primary` / `text.secondary` | — |
| Micro-badge / pill (`SIM`, `PERSO`, `Contrôle`) | `label.sm emphasized` | `text.onBrand` ou ton sémantique | `11/14 bold` |
| Moyenne générale (carte `Home`) | `headline.md emphasized` | `text.primary` | `28/35 bold` |
| Wordmark `Login` (`Kolybri`) | `display.sm emphasized` | `brand.primary` | `36/44 bold`, `letterSpacing: 0.4` |

---

## 4. Grille spatiale, rayons & tailles

### 4.1 Espacements (`spacing.*` — grille `4 dp` + micro-grille optique `2 dp`)

| Token | Valeur | Usage |
| :--- | :---: | :--- |
| `xxs` | `2` | Micro-grille optique uniquement : paire `titre + méta`, padding vertical `Pill` `xs` |
| `xs` | `4` | Micro-espaces internes |
| `sm` | `8` | Padding horizontal des en-têtes de section, espaces compacts |
| `smMd` | `12` | Padding vertical de carte (`cardPadV` std), espace icône + texte |
| `md` | `16` | Padding horizontal de carte (`cardPadH` std), padding standard |
| `mdLg` | `20` | Marges latérales / padding renforcé |
| `lg` | `24` | Padding haut des headers, padding des modales |
| `xl` | `32` | Grand espace / padding bas de scroll |
| `xxl` | `48` | Zones vides / loading |
| `screenX` | `20` | Marge latérale d'écran standard |
| `tileGap` | `4` | Écart entre tuiles détachées d'un même groupe (et entre header de section et 1ʳᵉ carte) |
| `cardGap` | `8` | Écart entre cartes indépendantes |
| `sectionGap` | `20` | Écart entre sections |
| `heroGap` | `24` | Écart après le header / bloc hero |

### 4.2 Rayons de courbure (`radius.*`)

| Token | Valeur | Échelle M3E | Usage |
| :--- | :---: | :--- | :--- |
| `tile` | `4` | XS | Coins internes des tuiles groupées, micro-tags, icône `DayViewBreak` |
| `sm` | `8` | S | Chips compacts, badges, icônes concentriques, presse `button`/`chip` |
| `input` | `12` | M | Champs de saisie, boutons, tuiles `Section` (Settings), presse `icon` |
| `md` | `16` | L | Conteneurs secondaires, avatar `Home` (`48×48`) |
| `card` | `16` | L (M3E) | Cartes principales, hero cards (`16/64 = 25 %`, aligné sur `cardPadH = 16`) |
| `lg` | `24` | *(legacy)* | **Déprécié** — à supprimer après migration de `Homeworks` |
| `modal` | `28` | XL (M3E) | Modales centrées (`AppModalCard`) et bottom sheets |
| `pill` | `999` | Full | Pills, chips, boutons circulaires, boutons CTA pilule |

> **Règle concentrique** : dans des conteneurs imbriqués, toujours calculer  
> `R_inner = max(4, R_outer - padding)`  
> *(exemples : `HeroSummaryCard.councilIconWrap` : `max(4, 16 - 12) = 4` ; avatar `SettingsScreen` : `outer = radius.md + 3 = 19`, `padding = 3`, `inner = radius.md = 16`).*

### 4.3 Gabarits de cartes, icônes & cibles tactiles

- **Carte de liste 2 lignes standard** : `minHeight: 64`, `paddingHorizontal: cardPadH (16)`, `paddingVertical: cardPadV (12)`, `gap: spacing.xxs (2)` *(hauteur naturelle `12 + 21 + 2 + 16 + 12 = 63 dp`)*.
- **Carte 1 ligne compacte** : `minHeight: 48`, `gap: 0` (ex. `HomeworksPreview` sans aperçu).
- **Ligne `Section` (Settings)** : `minHeight: 54` (`radiusExt = radius.input (12)`, `radiusInt = radius.tile (4)`, `gap: spacing.tileGap (4)`).
- **`ActiveCourseCard`** : exception `minHeight: 68` (colonne horaire + barre de progression).
- **Toujours utiliser `minHeight`** (jamais `height` fixe) sur un conteneur contenant du texte.
- **Icônes** (`iconSize.*`) : `xs: 12`, `sm: 16`, `md: 20`, `lg: 24`.
- **Cibles tactiles** (`touchTarget.*`) : `min: 44`, `comfortable: 48` (utiliser `hitSlop` si le visuel est plus compact).

---

## 5. Responsive (`BASE_WIDTH = 360`)

Hook : `useResponsive()` ([`src/themes/responsive.ts`](src/themes/responsive.ts)).  
Scale clampé entre `MIN_SCALE = 0.90` et `MAX_SCALE = 1.08`.  
En dev, `useDevViewportStore` permet de simuler : `auto`, `320dp`, `360dp`, `390dp`, `412dp`, `768dp`.

| Palier | Largeur | `screenX` | `cardPadH` | `cardPadV` | `heroCardMinH` | `avgChipMinW` | `headerBtnSize` | `columns` | `gutter` | `modalMaxW` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `compact` | `< 345 dp` | `16` | `12` | `12` | `52` | `56` | `40` | `4` | `12` | `≤ 360` |
| `standard` | `345–411 dp` | `20` | `16` | `12` | `56` | `64` | `40` | `4` | `16` | `≤ 360` |
| `large` | `412–599 dp` | `24` | `16` | `16` | `60` | `68` | `44` | `4` | `16` | `≤ 400` |
| `tablet` | `≥ 600 dp` | `24` | `20` | `16` | `64` | `72` | `44` | `8` | `16` | `≤ 480` |

- Toujours envelopper le contenu d'écran dans **`<ContentFrame>`** (`maxWidth: 680` sur tablette, centré).
- Fonction utilitaire : `ms(size, factor = 0.35)` pour redimensionner modérément les illustrations/mascottes.

---

## 6. Motion & haptique (Reanimated 4)

Tokens (`motion.*` dans [`src/themes/tokens.ts`](src/themes/tokens.ts)) :

- **Durées** : `fast: 120 ms`, `normal: 220 ms`, `slow: 320 ms`.
- **Accordéon** : `expandMs: 320`, `collapseMs: 230`, `resizeMs: 220`.
- **Stagger** (`StaggerTile`) : `offsetMs: 24`, `stepMs: 28`, `maxItems: 10`, `enterMs: 190`, `exitMs: 130`.
- **Ressorts M3E** :
  - `spatialFast` : `{ damping: 54, stiffness: 900 }` (`ζ ≈ 0.90`) — press-in, chevrons (`Selector`), micro-contrôles.
  - `spatial` : `{ damping: 36, stiffness: 500 }` (`ζ ≈ 0.81`) — menus, pills, transitions de layout.
  - `spatialSettle` : `{ damping: 36, stiffness: 420 }` (`ζ ≈ 0.88`) — relâchement / retour doux, entrée logo Login.
- **Courbes d'effet** : `enter: [0.2, 0, 0, 1]`, `exit: [0.4, 0, 1, 1]`.

**Règles impératives** :
1. **Zéro tableau de dépendances dans `useAnimatedStyle`** sur Reanimated 4 natif (provoque des warnings).
2. **Toujours respecter `useReducedMotion()`** (et `.reduceMotion(ReduceMotion.System)` sur les animations `entering`).
3. Sur `android` avec `lottie-react-native`, ne jamais muter `loop` à chaud ni démonter/remonter une composition via `key` lors d'une transition (pré-monter les couches avec `opacity` et piloter `play(0, endFrame)` via `onAnimationFinish`).

---

## 7. Catalogue des composants partagés

### 7.1 `ExpressivePressable` ([`src/components/ui/ExpressivePressable.tsx`](src/components/ui/ExpressivePressable.tsx))

Surface interactive standard : scale spring UI-thread, morphing de rayon, state layer / ripple teinté (`getStateLayerColor`) et haptique.

| Variant | `pressedScale` | `pressedOpacity` *(iOS)* | `radiusMorph` par défaut | Haptique par défaut |
| :--- | :---: | :---: | :---: | :--- |
| `card` | `0.985` | `0.92` | *(aucun)* | `light` |
| `button` | `0.96` | `0.90` | **`[12, 8]`** (`input → sm`, M3E officiel) | `light` |
| `chip` | `0.94` | `0.88` | `[18, 8]` | `selection` |
| `icon` | `0.90` | `0.86` | `[20, 12]` | `light` |

- `disableRipple` : désactive le voile/ripple (utilisé sur `NavigationBottomBar`, `HomeMascot`, `DayViewLeave`, champs de saisie).
- `radiusMorph={false}` : désactive le morphing de coins (ex. tuiles groupées, tabs).
- `disabled={true}` : applique automatiquement **`opacity: 0.48`**.
- Boutons ronds de header (`40/44 dp`) : toujours `variant="icon" radiusMorph={[headerBtnSize / 2, radius.input]} hitSlop={4}`.
- Boutons pilules (`minHeight: 48 | 52`) : toujours `variant="button" radiusMorph={[h / 2, radius.input]}`.

### 7.2 `GoBackHeader` ([`src/components/navigation/GoBackHeader.jsx`](src/components/navigation/GoBackHeader.jsx))

- Utilise `useSafeAreaInsets()` (**ne jamais** l'envelopper dans `<SafeAreaView edges={["top"]}>` pour éviter un double `insets.top`).
- `paddingTop: insets.top + spacing.lg (24)`, `paddingBottom: spacing.md (16)`.
- **Mode avec `title`** (sous-pages `Settings`, `PrivacyPolicyScreen`, `GradeDetailsScreen`) :
  - **Titre à gauche** (`headline.sm emphasized oneLine`) + **bouton rond `Undo2` à droite** (`headerBtnSize`, `colors.surface.default`, `iconSize.md = 20`, `strokeWidth: 2.5`).
  - **Sous-titre optionnel** en `position: "absolute"` dans la colonne du titre (`right: headerBtnSize + spacing.smMd`, n'approche jamais le bouton, n'agrandit jamais la zone fixe).
  - Piloté par `scrollY` (`useAnimatedScrollHandler`) : le sous-titre s'efface exactement (`opacity: 1 → 0`) quand le 1ᵉʳ élément le touche, et le titre glisse doucement de `-titleShift → 0` pour se centrer face au bouton fixe.

### 7.3 `Section` ([`src/components/display/Section.jsx`](src/components/display/Section.jsx))

- `radiusExt = radius.input (12)`, `radiusInt = radius.tile (4)`, `height = 54`, `label` en `title.md`, `subtitle` en `body.sm` `colors.text.secondary`.
- **Non interactif** (ni `onPress`, ni `onLongPress`, ni `disabled`) → rend une simple `<View>` (opacité `1`, **jamais grisée**).
- **Interactif** (`onPress` et/ou `onLongPress`) → `ExpressivePressable variant="card" radiusMorph={false}`.
- **Toute ligne contenant un `<Switch>`** doit être basculable en appuyant n'importe où sur la ligne (`onPress`).

### 7.4 Autres primitives clés

- **`Pill`** (`neutral` / `tinted` / `outline` / `solid`, tailles `xs` / `sm` / `md`) : `borderRadius: radius.pill`, `flexShrink: 0`.
- **`AppModalCard`** : `radius.modal (28)`, `maxWidth: modalMaxW`, `maxHeight: "88%"`, `colors.surface.default`, `borderWidth: 1` `colors.border.subtle`, ombre douce.
- **`TileCard`** / `dynamicBorderRadius(index, total, radiusInt, radiusExt)` : cartes groupées détachées.
- **`SubjectTitle`** : `title.md emphasized` (ou `title.sm emphasized`), `oneLine`, couleur matière verbatim.
- **`Skeleton`** : `colors.surface.muted`, pulse `0.65 ↔ 0.95` sur `800 ms` (respecte `useReducedMotion()`).
- **`StaggerTile`** : entrée/sortie décalée `translateY: 10 → 0`, `scale: 0.975 → 1`, `opacity: 0 → 1`.
- **`ContentFrame`** : centre et limite la largeur (`680 dp` tablette + viewport dev simulé).
- **`Selector`** : déclencheur en `title.md emphasized`, items dropdown en `body.lg` (`emphasized` si actif), chevron `motion.spring.spatialFast`. Ne plus passer `fontSize={...}`.
- **Prévention des cycles d'imports** : `CopyButton.tsx` importe directement `@/components/ui/ExpressivePressable` ; `SubjectTitle.tsx` importe directement `@/components/core/Text`.

---

## 8. Signatures visuelles par écran

### Accueil (`Home`)
- **Avatar paramètres** : `48×48`, `radius.md (16)`, `radiusMorph={[radius.md, radius.input]}` (`16 → 12`).
- **Salutation** : `headline.sm` `text.secondary` + prénom en `display.sm family="petrona"`.
- **Mascotte `HomeMascot`** : couches Tier 1 / Tier 2 pré-montées, `loop={false}` constant, synchro exacte frame `180 → 0` via `onAnimationFinish` + watchdogs de secours, `disableRipple`.
- **`ActiveCourseCard`** : `minHeight: 68`. Le bandeau `• EN COURS` / `• DERNIER COURS DE LA JOURNÉE !` est en **`position: "absolute"`** (`bottom: "100%"`, `marginBottom: spacing.xs`, `oneLine`) pour ne **jamais** modifier la hauteur des blocs en dessous.
- **`GeneralAveragePreview`** : `MOYENNE GÉNÉRALE` en `title.md emphasized uppercase`, valeur en `headline.md emphasized`, `minHeight: 64`.
- **`LastGrades`** : **100 % monochrome** (`text.primary` / `text.secondary`, **aucune** couleur matière ni `brand.primary`, réservé à une future pastille « nouvelle note »), coins externes `radius.md (16)`, internes/haut `radius.sm (8)`, `gap: 4`.
- **`HomeworksPreview`** : 2 lignes (`minHeight: 64`, `gap: 2`) ou 1 ligne (`minHeight: 48`, `gap: 0`), `ProgressBar` `width: 64` `height: 8`. Les **devoirs personnalisés** reprennent exactement le style `SIM` des notes : `tint.soft`, bordure pointillée `1.5 px` `tint.border`, badge `Pill` plein **`PERSO`** `colors.brand.primary`.

### Notes (`Grades` — écran de référence)
- Header unifié avec `Selector` de période + compteur de simulations + bouton circulaire `+` (`headerBtnSize`, `brand.primary`).
- **`HeroSummaryCard`** : synthèse période + barre conseil de classe (icône concentrique `radius.tile`, bouton `Bilan` en `disabled` tant qu'aucune donnée conseil réelle n'est disponible).
- **`DisciplineCard`** : accordéon mesuré sur le thread UI + `StaggerTile`.
- **`GradeRows`** : lignes normales + simulations **`SIM`** (fond `tint.soft`, bordure pointillée `1.5 px` `tint.border`, badge plein `SIM`).
- **`GradeDetailModal`** & **`GradeDetailsScreen`** : `AppModalCard` (modale) ou `GoBackHeader title="Détail de la note"` sans double `insets.top` (écran dédié).

### Emploi du temps (`Timetable`)
- Cartes de cours : fond teinté `withAlpha(course.color, tint.band)`, **sans point coloré**, titre `<SubjectTitle>`.
- Hauteur continue proportionnelle à la durée : `Math.round(Math.max(64, (duration.int - 1) * 40 + 64))` (`≤ 1h → 64`, `1h20 → 77`, `1h30 → 84`, `2h → 104`, `3h → 144`). Pause `DayViewBreak` : `minHeight: 64`, icône concentrique `radius.tile (4)`.
- **Statuts de cours** *(zéro vieille bordure `borderWidth: 2`)* :
  - **`Annulé` / `Dispensé`** : fond neutre `colors.surface.muted` (perte de la couleur matière), contenu à `opacity: 0.35` (titre barré si annulé), tampon centré par-dessus (`StyleSheet.absoluteFill`, `pointerEvents="none"`) : `Pill` `size="md"`, `label.lg emphasized uppercase`, **`rotate: "-7deg"`**, fond `colors.state.warning` (`Annulé`) ou `colors.text.secondary` (`Dispensé`).
  - **`Modifié`** : provisoirement `Pill` **`Modifié`** (`colors.brand.primary`, `onBrand`) à côté du titre.

### Messagerie (`Messaging`)
- `Selector` de dossier en haut + bouton recherche circulaire (`headerBtnSize`) à droite qui s'étend en barre de recherche avec `TextInput` centré (`includeFontPadding: true`, `textAlignVertical: "center"`).
- Boîte de réception groupée par date (headers `title.sm emphasized uppercase text.primary`, `gap: 4`).
- Nom d'expéditeur = `title.md emphasized` (identique aux matières).

### Paramètres (`Settings`)
- **`SettingsScreen`** : header fixe `[Paramètres] [X]` (`headline.sm emphasized`, `X` Lucide `20` `strokeWidth: 2.5` à droite, `paddingTop: 24`, `paddingBottom: 16`), avatar concentrique `19 / 16`, groupes `Section` `12/4` (`gap: 4`).
- **Sous-pages** (`SettingSectionLayout`) : `GoBackHeader` fixe `[Titre] [Undo2]` + fade sous-titre au scroll, `ContentFrame`, toutes les lignes à `<Switch>` cliquables sur toute la ligne.
- **`Plus`** : appui long (`onLongPress`) copie `Clé : Valeur` via `copyToClipboard` + haptique `success` + toast Reanimated ; 5 taps sur *Numéro de build* = easter egg.
- **`À propos`** : ligne 2 colonnes réservée aux liens courts externes (**`Github`** | **`Discord`**), pages internes en pleine largeur (**`Contributeurs`**, **`Partager l'application`**, **`Plus...`**). `Share` ouvre `SharePopup` (`transparentModal`).

### Auth (`Login`, `PrivacyPolicy`, `A2fSelectableModal`)
- **`LoginScreen`** :
  - `colors.background.app` + léger dégradé d'ambiance en haut (`60-30-10`).
  - Liens communauté discrets en haut à droite (`Discord` via `DISCORD_URL`, `GitHub` via `GITHUB_URL`, `headerBtnSize`).
  - Logo `<Kolybri size={96} />` (entrée calme `motion.spring.spatialSettle`, sans halo) + titre **`Kolybri`** en `display.sm emphasized colors.brand.primary`.
  - Cascade d'entrée `FadeInDown` (`ReduceMotion.System`).
  - Formulaire `KeyboardAvoidingView` + `ScrollView keyboardShouldPersistTaps="handled"` : champs alignés à gauche, `radius.input (12)`, `borderWidth: 1.5` (neutre / `brand.primary` focus / `state.warning` erreur), `includeFontPadding: true`, `textAlignVertical: "center"`, bouton œil `44 dp`.
  - Checkbox *Rester connecté* cliquable sur toute la ligne.
  - Bouton CTA **pilule** (`minHeight: 52`, `radius.pill`, `radiusMorph={[26, radius.input]}`, glissade `ArrowRight` au press, `disabled` si champs vides ou loading).
  - Footer : *« Client indépendant non affilié à École Directe »* + lien `Politique de confidentialité et CGU`.
- **`PrivacyPolicyScreen`** : `GoBackHeader` avec fade sous-titre + **4 onglets chips** (`Confidentialité` | `CGU` | `Crédits` | `Licence`) + cartes `radius.card`.
- **`A2fSelectableModal`** : `AppModalCard` dans `colors.background.modal`, sans badge icône, sans séparateur au-dessus du footer. Tuiles groupées `16 / 4` (`gap: 4`, `minHeight: 52`) ; l'option sélectionnée passe ses 4 coins à `radius.card (16)` avec fond `tint.medium`, texte `brand.primary emphasized` et coche `Check` pleine. Liste responsive `maxHeight: Math.max(320, Math.round(height * 0.5))`. Footer égal `Annuler` (`surface.muted`) / `Valider` (`brand.primary`).

---

## 9. Formulaires, autofill & accessibilité

### 9.1 Autofill gestionnaires de mots de passe (React Native / Android / iOS)

| Champ | `autoComplete` | `textContentType` | `importantForAutofill` | Autres props |
| :--- | :--- | :--- | :--- | :--- |
| Identifiant | `"username"` | `"username"` | `"yes"` | `autoCapitalize="none"`, `autoCorrect={false}`, `spellCheck={false}`, `returnKeyType="next"`, `submitBehavior="submit"` |
| Mot de passe | `"current-password"` | `"password"` | `"yes"` | `secureTextEntry={!visible}`, `autoCapitalize="none"`, `autoCorrect={false}`, `spellCheck={false}`, `returnKeyType="go"` |
| Code OTP | `"sms-otp"` | `"oneTimeCode"` | `"yes"` | `keyboardType="number-pad"` |

- Garder les 2 champs montés et visibles ensemble avec des `key` stables.
- Toujours `keyboardShouldPersistTaps="handled"` sur le `ScrollView` de formulaire.
- Pour retirer le rectangle jaune natif Android (`android:autofilledHighlight`), il faut passer par le thème Android natif (`@android:color/transparent` via config plugin Expo + rebuild).

### 9.2 Accessibilité (A11y)

- `accessibilityRole`, `accessibilityLabel` et `accessibilityState` (`checked`, `selected`, `expanded`, `disabled`, `busy`) obligatoires sur chaque contrôle interactif.
- `accessibilityLiveRegion="polite"` sur les bannières d'erreur dynamiques.
- Ne jamais communiquer un état uniquement par la couleur (associer texte et/ou icône).
- Contraste texte ≥ `4.5:1`.
- Respecter systématiquement `useReducedMotion()`.

---

## 10. Checklist & anti-patterns à éviter

- [ ] Aucun preset legacy (`heading.*`, `cardTitle.*`, `metric.*`, `control.*`, `badge.*`, `meta.*`, `label2`, `caption`)
- [ ] Aucun `size=`, `weight="semibold"` manuel, `maxFontSizeMultiplier` manuel, ni `tabular-nums`
- [ ] Aucun `radius.lg` ni rayon/espacement hors grille `4 dp` (sauf `xxs: 2` optique)
- [ ] Aucune opacité magique `withAlpha(..., 0.xx)` si un token `getTintAlpha(isDark)` convient
- [ ] Contenu d'écran enveloppé dans `<ContentFrame>` avec `useResponsive()`
- [ ] `GoBackHeader` **jamais** imbriqué dans un `<SafeAreaView edges={["top"]}>`
- [ ] Aucun tableau de dépendances dans `useAnimatedStyle(...)`
- [ ] `ExpressivePressable` utilisé pour tout contrôle tactile (sauf animation sur-mesure Reanimated déjà calibrée ou backdrop de modale)
- [ ] `minHeight` utilisé au lieu de `height` fixe sur les cartes contenant du texte
- [ ] `npx tsc --noEmit` passe avec **0 erreur**

---

## 11. État de migration du dépôt (commit `3a99b7c`)

- [x] **Fondations & tokens** (`tokens.ts`, `light.ts`, `dark.ts`, `color.ts`, `responsive.ts`, `src/components/ui/`)
- [x] **Composants partagés** (`src/components/` — `Section`, `GoBackHeader`, `Selector`, `A2fSelectableModal`, `NavigationBottomBar`, modales, etc.)
- [x] **Notes (`Grades`)** — écran de référence + `GradeDetailsScreen`
- [x] **Accueil (`Home`)** — y compris `HomeMascot`, `ActiveCourseCard`, `HomeworksPreview` (`PERSO`)
- [x] **Messagerie (`Messaging`)**
- [x] **Emploi du temps (`Timetable`)** — hauteurs proportionnelles + overlays `Annulé` / `Dispensé` (`ViewSelector` supprimé)
- [x] **Paramètres (`Settings`)** — 13 écrans + `Plus` copiable au maintien
- [x] **Auth** — `LoginScreen.tsx`, `PrivacyPolicyScreen.tsx`, `A2fSelectableModal.tsx`
- [ ] **Devoirs (`Homeworks`)** — rework complet restant (7 fichiers UI + nettoyage data)
- [ ] **Petits restes** : `SplashScreen.jsx`, `ErrorToast.tsx`, `GuestTestButtons.jsx`
- [ ] **Clôture** : suppression de `legacyTypography` et `radius.lg` dans `src/themes/tokens.ts`

### Points connus volontairement laissés
- `TimetableContent.tsx` : placeholder `<Text>CACA</Text>` dans `WeekView` (non activé).
- `HeroSummaryCard.tsx` : bouton `Bilan` en `disabled` (attente de vraies données conseil de classe).
- `Contributors.jsx` : appelle encore `Kolybri-Lab/EcoleDirectePlus-Mobile` (contrairement à `PrivacyPolicyScreen.tsx` / `app.config.js` qui pointent sur `Kolybri-Lab/Kolybri-App`).
- `SettingsScreen` / `Contributors` / `ReleaseNotes` / `Home` / `Messaging` / `Timetable` : chargement initial encore sur spinner (remplaçable par `<Skeleton>`).
