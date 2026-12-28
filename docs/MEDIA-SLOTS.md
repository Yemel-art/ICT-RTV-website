# Media slots
Status today: **Editable** = replaceable in `/admin`. An empty slot shows a branded "photo to come" tile (home) or nothing (About, Services).
| Slot | Page | Type | Ratio | Status |
|---|---|---|---|---|
| news.<slug> image | News | image | free (3:2 recommended) | Editable; credit field |
| events.<slug> image/flyer | Events | image | 3:2 or 3:4 | Editable (one image per event) |
| podcasts.<slug> thumbnail | Podcasts | image | 16:9 | Editable |
| podcasts.<slug> video | Podcasts | YouTube link (champ « Lien YouTube » ; lecteur youtube-nocookie chargé au clic) ou ancien MP4 conservé | 16:9 | Editable |
| team.<id> portrait | Our Team | image | 4:5 | Editable |
| shows.<slug> photo | TV & Shows, show page | image | 3:2 on the list, cropped 16:9 on the show page | Editable (admin > Émissions); keep the subject centred. Home show cards use home.shows.N first, else this photo |
| home.shows.1-6 (gallery tiles) | Home | image | 4:5 | Editable (admin > Photos du site) |
| home.moments.1-12 (marquee rows) | Home | image | 3:2 | Editable (Photos du site) |
| menu.<page> (11, menu previews) | Menu | image | 4:5 | Editable (Photos du site > Menu); falls back to about.main, home.shows.1, services.weddings.photo, home.moments.1 |
| home.hero.slide.1-6 | Home (slideshow behind the slogan) | image | 16:9 | Editable (Photos du site > Accueil). Empty = example photos; once one is uploaded only uploaded ones show |
| split.production / split.media | Split (home 08, Media Services) + Production / Media page heroes | image | 16:9, subject centred (cropped to portrait on phones) | Editable (Photos du site > Production / Média). Empty = example photo |
| home.hero.video | Home (behind the slogan) | Archive : ancien MP4 éventuel, plus affiché ; nouveaux envois vidéo refusés | 16:9 | Lecture seule (l'ancien fichier reste lisible, jamais supprimé) |
| home.hero.still | Home (behind the slogan) | image | 16:9 | Editable. Shown first, alone on reduced motion/data saver, or alone if there is no video. Best as the video's first frame |
| About presentation video | About | video | 16:9 | Not built |
| about.main | About | image | 16:9 | Editable (Photos du site) |
| services.<category>.photo (5) | Media Services | image | 3:2 | Editable (Photos du site) |
Every uploaded image stores a credit (brand rule: "Photo: Name / ICT.RTV"). Stock images must be logged with source URL and licence in an asset register (not yet created; no stock image has been added).
