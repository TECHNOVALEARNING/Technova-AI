# Modèles PowerPoint

Ce dossier sert à intégrer des modèles PowerPoint dans TechNova (Templates → Présentation et Canva → Modèles PowerPoint). Les aperçus sont identiques à l'original.

## Ajouter des modèles

1. **Les fichiers :** déposez les fichiers `.pptx` dans ce dossier. Ils ne sont pas envoyés sur Git (voir `.gitignore`), ils sont trop lourds.
2. **Les informations :** décrivez chaque modèle dans `catalog.json` (voir `catalog.example.json`) :
   - le titre en français et en anglais ;
   - une courte description ;
   - la catégorie ;
   - la mention de licence.
   
   Un fichier absent du catalogue garde son nom de fichier comme titre.
3. **Les polices :** installez sur l'ordinateur toutes les polices utilisées par les modèles. Le script liste celles qui manquent.
4. **Les aperçus :** lancez l'export, qui a besoin de Windows et de Microsoft PowerPoint :

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/import-pptx-templates.ps1
   ```

   PowerPoint ouvre chaque fichier et exporte chaque diapositive visible en image dans `public/media/pptx-templates/<slug>/` :
   - `slide-NN.webp` : 1600 px au plus sur le grand côté ;
   - `thumb-NN.webp` : 480 px (PowerPoint exporte en JPEG, puis le script convertit en WebP, environ 3 fois plus léger).
   
   Il découpe aussi chaque diapositive en calques pour l'éditeur Créativité :
   - les textes (police, graisse, taille, couleur, alignement…) et les images deviennent des éléments modifiables ;
   - le reste (fond, motifs, formes, décor) devient le « motif » de la diapositive : `bg-NN.webp`, `bgthumb-NN.webp` et `img-NN-KK.webp` ;
   - `scripts/build-pptx-layers.mjs` écrit `<slug>/layers.json` et `src/lib/pptx-slots.json` (les textes que l'IA du chat remplit).

   Comptez environ 15 secondes par modèle. Le script écrit aussi `src/lib/pptx-templates.json`.
5. **Les fichiers originaux :** envoyez les `.pptx` dans le stockage privé. Cela suppose que la migration `drizzle/migrations/0063_pptx_templates_bucket.sql` a été exécutée une fois dans l'éditeur SQL de Supabase.

   ```powershell
   node --env-file=.env scripts/upload-pptx-templates.mjs
   ```

6. **La mise en ligne :** commitez les images, les `layers.json`, `src/lib/pptx-templates.json` et `src/lib/pptx-slots.json`, puis déployez.

## Qui voit quoi

- **Les aperçus :** tout le monde voit toutes les diapositives, telles que PowerPoint les dessine.
- **« Modifier ce modèle » :** gratuit pour tous, comme les autres modèles Créativité. Textes, images et couleurs du motif se modifient en ligne, puis s'exportent en PowerPoint, PDF ou lien.
- **Le chat :** une demande de PowerPoint utilise d'abord un de ces modèles à motifs quand son style convient au sujet.
- **Le fichier `.pptx` :** il se télécharge à partir du forfait Creator, comme les modèles officiels du Registry. Le seuil se règle dans `src/lib/plans.ts` (`pptx_templates`).
- **Le contrôle :** le serveur vérifie le forfait, puis donne un lien signé valable 2 minutes. Le stockage n'est jamais lisible depuis le navigateur.

## Droits

N'importez que des modèles que vous avez créés, ou dont la licence autorise la redistribution. Les modèles Canva ou SlidesCarnival, par exemple, ne peuvent pas être revendus ni redistribués comme modèles.

> Les deux scripts retirent aussi les aperçus et les fichiers stockés des présentations qui ne sont plus dans `templates-pptx/` : anciens et nouveaux modèles ne se mélangent jamais.
