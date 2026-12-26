import type {Lang} from '../i18n/routes';
/* Production — Creative Production & Communication Studio.
   Bilingual copy (EN = official brief wording, FR = translation to review), services, event coverage,
   packages, community management, portfolio placeholders and strengths. Pure data: also imported by the server
   (SEO titles/descriptions, sitemap, photo slots). Prices for event coverage stay in data/services.ts so the
   admin can edit them. */
export type Bi={en:string;fr:string};
export const pick=(b:Bi,l:Lang)=>b[l];

export type ProdService={
 id:string;num:string;title:Bi;desc:Bi;items:Bi[];
 slot:string;fallback:string;alt:Bi;
};
export const P_SERVICES:ProdService[]=[
 {id:'audiovisual-production',num:'01',slot:'production.svc.audiovisual',fallback:'/production/svc-audiovisual.webp',
  title:{en:'AUDIOVISUAL PRODUCTION',fr:'PRODUCTION AUDIOVISUELLE'},
  desc:{en:'Bringing your stories to life through professional visual content.',fr:'Donner vie à vos histoires grâce à un contenu visuel professionnel.'},
  alt:{en:'Film crew shooting with a professional cinema camera in the street',fr:'Équipe de tournage filmant avec une caméra de cinéma professionnelle dans la rue'},
  items:[
   {en:'Professional Photography',fr:'Photographie professionnelle'},
   {en:'Video Production & Editing',fr:'Production et montage vidéo'},
   {en:'Event Coverage',fr:'Couverture d’événements'},
   {en:'Live Streaming',fr:'Diffusion en direct (live streaming)'},
   {en:'Promotional & Corporate Videos',fr:'Vidéos promotionnelles et corporate'},
   {en:'Photo Albums & Printing',fr:'Albums photo et impressions'}]},
 {id:'digital-communication',num:'02',slot:'production.svc.digital',fallback:'/production/svc-digital.webp',
  title:{en:'DIGITAL COMMUNICATION',fr:'COMMUNICATION DIGITALE'},
  desc:{en:'Building connections and growing your audience through effective digital strategies.',fr:'Créer du lien et développer votre audience grâce à des stratégies digitales efficaces.'},
  alt:{en:'Hands using a smartphone in front of a computer screen',fr:'Mains manipulant un smartphone devant un écran d’ordinateur'},
  items:[
   {en:'Digital Communication Strategy',fr:'Stratégie de communication digitale'},
   {en:'Community Management',fr:'Gestion de communauté (community management)'},
   {en:'Social Media Management',fr:'Gestion des réseaux sociaux'},
   {en:'Social Media Advertising',fr:'Publicité sur les réseaux sociaux'},
   {en:'Digital Content Creation',fr:'Création de contenus digitaux'},
   {en:'Online Brand Visibility',fr:'Visibilité en ligne de la marque'}]},
 {id:'graphic-design-branding',num:'03',slot:'production.svc.graphic',fallback:'/production/svc-graphic.webp',
  title:{en:'GRAPHIC DESIGN & BRANDING',fr:'DESIGN GRAPHIQUE & BRANDING'},
  desc:{en:'Creating distinctive visual identities that make brands recognizable.',fr:'Créer des identités visuelles distinctives qui rendent les marques reconnaissables.'},
  alt:{en:'Graphic designer working on visual layouts at a desk seen from above',fr:'Designer graphique travaillant sur des maquettes visuelles à son bureau, vu de dessus'},
  items:[
   {en:'Logo Design',fr:'Création de logo'},
   {en:'Visual Identity',fr:'Identité visuelle'},
   {en:'Brand Guidelines',fr:'Charte graphique'},
   {en:'Posters, Flyers & Brochures',fr:'Affiches, flyers et brochures'},
   {en:'Business Cards',fr:'Cartes de visite'},
   {en:'Social Media Designs',fr:'Visuels pour réseaux sociaux'}]},
 {id:'web-design-development',num:'04',slot:'production.svc.web',fallback:'/production/svc-web.webp',
  title:{en:'WEB DESIGN & DEVELOPMENT',fr:'CONCEPTION & DÉVELOPPEMENT WEB'},
  desc:{en:'Building modern, responsive and professional websites that strengthen your online presence.',fr:'Concevoir des sites web modernes, responsives et professionnels qui renforcent votre présence en ligne.'},
  alt:{en:'Website wireframe sketches, a phone and a pen on a wooden desk',fr:'Croquis de maquettes de site web, un téléphone et un stylo sur un bureau en bois'},
  items:[
   {en:'Business Websites',fr:'Sites web pour entreprises'},
   {en:'Portfolio Websites',fr:'Sites portfolio'},
   {en:'Landing Pages',fr:'Landing pages (pages d’atterrissage)'},
   {en:'E-commerce Websites',fr:'Sites e-commerce'},
   {en:'Website Redesign',fr:'Refonte de site web'},
   {en:'Website Maintenance',fr:'Maintenance de site web'}]},
 {id:'creative-solutions',num:'05',slot:'production.svc.creative',fallback:'/production/svc-creative.webp',
  title:{en:'CREATIVE SOLUTIONS',fr:'SOLUTIONS CRÉATIVES'},
  desc:{en:'Integrated creative services designed to meet your unique business and communication needs.',fr:'Des services créatifs intégrés conçus pour répondre à vos besoins uniques en matière de business et de communication.'},
  alt:{en:'Team members joining hands over a table with laptops and notebooks',fr:'Membres d’une équipe réunissant leurs mains au-dessus d’une table avec ordinateurs et carnets'},
  items:[
   {en:'Customized Creative Packages',fr:'Packs créatifs personnalisés'},
   {en:'Brand Launch Solutions',fr:'Solutions de lancement de marque'},
   {en:'Business Communication Solutions',fr:'Solutions de communication d’entreprise'},
   {en:'Integrated Content Campaigns',fr:'Campagnes de contenu intégrées'},
   {en:'Event & Promotional Campaigns',fr:'Campagnes événementielles et promotionnelles'}]},
];
export const svcById=(id:string)=>P_SERVICES.find(s=>s.id===id);

export const P_WEB={
 price:{en:'50,000 XAF',fr:'50 000 XAF'} as Bi,
 note:{en:"Final pricing depends on the website's features, number of pages and specific requirements.",fr:'Le prix final dépend des fonctionnalités du site, du nombre de pages et des besoins spécifiques.'} as Bi,
 cta:{en:'Explore Web Solutions',fr:'Découvrir nos solutions web'} as Bi};

/* Event coverage: six options with professional descriptions. */
export type EventOpt={id:string;title:Bi;desc:Bi};
export const P_EVENT_OPTIONS:EventOpt[]=[
 {id:'pictures-only',title:{en:'PICTURES ONLY',fr:'PHOTOS SEULES'},
  desc:{en:'Professional event photography that captures the key moments, the people and the atmosphere of your event.',fr:'Une couverture photo professionnelle qui immortalise les moments clés, les invités et l’ambiance de votre événement.'}},
 {id:'videos-only',title:{en:'VIDEOS ONLY',fr:'VIDÉOS SEULES'},
  desc:{en:'Professional video coverage that turns your event into a clear, engaging visual story.',fr:'Une couverture vidéo professionnelle qui transforme votre événement en une histoire visuelle claire et captivante.'}},
 {id:'pictures-videos',title:{en:'PICTURES & VIDEOS',fr:'PHOTOS & VIDÉOS'},
  desc:{en:'Complete photo and video coverage in one service, so every important moment is captured in stills and motion.',fr:'Une couverture photo et vidéo complète en une seule prestation : chaque moment important est saisi en images fixes et en mouvement.'}},
 {id:'pictures-videos-live',title:{en:'PICTURES, VIDEOS & LIVE STREAMING',fr:'PHOTOS, VIDÉOS & DIFFUSION EN DIRECT'},
  desc:{en:'Photo and video coverage combined with live streaming, so guests and audiences can follow your event as it happens.',fr:'Une couverture photo et vidéo associée à la diffusion en direct, pour permettre à vos invités et à votre audience de suivre l’événement en temps réel.'}},
 {id:'mobile',title:{en:'MOBILE EVENT COVERAGE',fr:'COUVERTURE MOBILE DE L’ÉVÉNEMENT'},
  desc:{en:'Flexible photo and video coverage captured with mobile devices — a lighter setup for informal events and social media content.',fr:'Une couverture photo et vidéo flexible réalisée avec des appareils mobiles : une formule plus légère, adaptée aux événements informels et aux contenus pour les réseaux sociaux.'}},
 {id:'albums',title:{en:'PHOTO ALBUMS & PICTURE ENLARGEMENTS',fr:'ALBUMS PHOTO & AGRANDISSEMENTS'},
  desc:{en:'Photo album design and printing, plus picture enlargement and printing to turn your favourite images into lasting keepsakes.',fr:'Conception et impression d’albums photo, agrandissement et impression de vos plus belles images pour en faire des souvenirs durables.'}},
];
/* Event types used in the starting-price lists (same order and ids as CATS / DEFAULTS in data/services.ts). */
export const P_EVENT_TYPES:Record<string,Bi>={
 weddings:{en:'Weddings',fr:'Mariages'},birthdays:{en:'Birthdays',fr:'Anniversaires'},meetings:{en:'Meetings',fr:'Réunions'},
 conferences:{en:'Conferences',fr:'Conférences'},concerts:{en:'Concerts',fr:'Concerts'}};

/* Packages: no prices invented; every inquiry goes through the quote form. */
export type Pack={id:string;num:string;title:Bi;target:Bi;includes:Bi[]};
export const P_PACKS:Pack[]=[
 {id:'brand-identity',num:'01',title:{en:'BRAND IDENTITY PACK',fr:'PACK IDENTITÉ DE MARQUE'},
  target:{en:'Startups and entrepreneurs.',fr:'Startups et entrepreneurs.'},
  includes:[
   {en:'Logo Design',fr:'Création de logo'},
   {en:'Color Palette & Typography',fr:'Palette de couleurs & typographie'},
   {en:'Basic Visual Identity',fr:'Identité visuelle de base'},
   {en:'Business Card Design',fr:'Création de cartes de visite'},
   {en:'Social Media Profile Visuals',fr:'Visuels de profils pour réseaux sociaux'}]},
 {id:'digital-starter',num:'02',title:{en:'DIGITAL STARTER PACK',fr:'PACK DÉMARRAGE DIGITAL'},
  target:{en:'New businesses.',fr:'Nouvelles entreprises.'},
  includes:[
   {en:'Basic Business Website',fr:'Site web d’entreprise de base'},
   {en:'Social Media Account Setup',fr:'Création des comptes sur les réseaux sociaux'},
   {en:'Basic Graphic Designs',fr:'Créations graphiques de base'},
   {en:'Digital Presence Consultation',fr:'Consultation sur la présence digitale'}]},
 {id:'content-creation',num:'03',title:{en:'CONTENT CREATION PACK',fr:'PACK CRÉATION DE CONTENU'},
  target:{en:'Brands and organizations.',fr:'Marques et organisations.'},
  includes:[
   {en:'Professional Photography',fr:'Photographie professionnelle'},
   {en:'Short-form Video Production',fr:'Production de vidéos courtes'},
   {en:'Promotional Content',fr:'Contenus promotionnels'},
   {en:'Social Media Graphics',fr:'Visuels pour réseaux sociaux'},
   {en:'Content Editing',fr:'Édition de contenus'}]},
 {id:'digital-communication',num:'04',title:{en:'DIGITAL COMMUNICATION PACK',fr:'PACK COMMUNICATION DIGITALE'},
  target:{en:'Growing businesses.',fr:'Entreprises en croissance.'},
  includes:[
   {en:'Community Management',fr:'Gestion de communauté (community management)'},
   {en:'Social Media Management',fr:'Gestion des réseaux sociaux'},
   {en:'Monthly Content Planning',fr:'Planification mensuelle des contenus'},
   {en:'Graphic Design',fr:'Design graphique'},
   {en:'Performance Monitoring',fr:'Suivi des performances'},
   {en:'Monthly Reporting',fr:'Rapports mensuels'}]},
];
export const P_CUSTOM={id:'custom',eyebrow:{en:'Option 05',fr:'Option 05'} as Bi,
 title:{en:'CUSTOM CREATIVE SOLUTIONS',fr:'SOLUTIONS CRÉATIVES SUR MESURE'} as Bi,
 desc:{en:'Every project is unique. We create customized solutions based on your objectives, needs and budget.',fr:'Chaque projet est unique. Nous créons des solutions sur mesure en fonction de vos objectifs, de vos besoins et de votre budget.'} as Bi,
 cta:{en:'Build Your Custom Package',fr:'Composer votre pack sur mesure'} as Bi};

/* Community management (within Digital Communication). No prices or monthly deliverables are invented. */
export const P_CM_ONE:Bi[]=[
 {en:'Social Media Account Setup',fr:'Configuration des comptes de réseaux sociaux'},
 {en:'Social Media Audit',fr:'Audit des réseaux sociaux'},
 {en:'Communication Strategy',fr:'Stratégie de communication'},
 {en:'Content Calendar Creation',fr:'Création de calendrier de contenus'},
 {en:'Profile Optimization',fr:'Optimisation des profils'},
 {en:'Campaign Setup',fr:'Mise en place de campagnes'},
];
export const P_CM_LEVELS:{id:string;name:Bi}[]=[
 {id:'essential',name:{en:'Essential',fr:'Essentiel'}},
 {id:'professional',name:{en:'Professional',fr:'Professionnel'}},
 {id:'premium',name:{en:'Premium',fr:'Premium'}},
];

/* Portfolio: categories from the brief. Every visual is a placeholder (sample stock photo from Pexels) until real
   project material is supplied; no client names, awards or completed projects are invented. Each visual can be
   replaced from the admin (Photos et vidéos du site → Production → Portfolio). */
export const P_WORK_CATS:{id:string;name:Bi}[]=[
 {id:'photography',name:{en:'Photography',fr:'Photographie'}},
 {id:'videography',name:{en:'Videography',fr:'Vidéographie'}},
 {id:'event-coverage',name:{en:'Event Coverage',fr:'Couverture d’événements'}},
 {id:'graphic-design',name:{en:'Graphic Design',fr:'Design graphique'}},
 {id:'branding',name:{en:'Branding',fr:'Branding'}},
 {id:'website-design',name:{en:'Website Design',fr:'Design de sites web'}},
 {id:'digital-communication',name:{en:'Digital Communication',fr:'Communication digitale'}},
];
export type WorkItem={n:number;cat:string;slot:string;fallback:string;alt:Bi};
const W=(n:number,cat:string,alt:Bi):WorkItem=>({n,cat,slot:`production.work.${n}`,fallback:`/production/work-${n}.webp`,alt});
export const P_WORK:WorkItem[]=[
 W(1,'photography',{en:'Photographer holding a camera in a sunflower field',fr:'Photographe tenant un appareil photo dans un champ de tournesols'}),
 W(2,'event-coverage',{en:'Concert crowd with hands raised in warm stage light',fr:'Public en concert, mains levées dans une lumière de scène chaude'}),
 W(3,'graphic-design',{en:'Graphic design workspace with a screen full of visuals',fr:'Espace de création graphique avec un écran composé de visuels'}),
 W(4,'digital-communication',{en:'Hand holding a smartphone showing social media icons',fr:'Main tenant un smartphone affichant des icônes de réseaux sociaux'}),
 W(5,'videography',{en:'Video camera monitor filming behind the scenes',fr:'Écran de contrôle d’une caméra vidéo en tournage'}),
 W(6,'branding',{en:'Brand identity flat lay with keyboard, notebook and colour swatches',fr:'Mise à plat d’identité de marque : clavier, carnet et nuancier'}),
 W(7,'website-design',{en:'Website wireframe sketches on paper',fr:'Maquettes de sites web dessinées sur papier'}),
 W(8,'event-coverage',{en:'Crowd celebrating under falling confetti at an outdoor event',fr:'Foule célébrant sous des confettis lors d’un événement en plein air'}),
 W(9,'photography',{en:'Close-up of a professional cinema camera',fr:'Gros plan sur une caméra de cinéma professionnelle'}),
 W(10,'graphic-design',{en:'Designer working on layouts on a laptop',fr:'Designer travaillant sur des maquettes à l’ordinateur'}),
 W(11,'website-design',{en:'Laptop, smartphone and coffee on a desk while coding',fr:'Ordinateur portable, smartphone et café sur un bureau pendant le développement'}),
 W(12,'digital-communication',{en:'Two people looking at a smartphone together',fr:'Deux personnes consultant un smartphone ensemble'}),
 W(13,'videography',{en:'Film crew shooting with a professional cinema camera',fr:'Équipe de tournage filmant avec une caméra de cinéma professionnelle'}),
 W(14,'branding',{en:'Hand-lettering sketches and markers for a visual identity',fr:'Croquis de lettrage et feutres pour une identité visuelle'}),
];

/* Why choose ICT.RTV? */
export const P_WHY:{title:Bi;text:Bi}[]=[
 {title:{en:'Creative Excellence',fr:'Excellence créative'},text:{en:'We approach every project with an artistic standard and a close attention to detail.',fr:'Nous abordons chaque projet avec une exigence artistique et une attention particulière aux détails.'}},
 {title:{en:'Professional Production',fr:'Production professionnelle'},text:{en:'Professional tools, methods and quality standards at every stage of production.',fr:'Des outils, des méthodes et des standards de qualité professionnels à chaque étape de la production.'}},
 {title:{en:'Integrated Solutions',fr:'Solutions intégrées'},text:{en:'Audiovisual, design, web and communication brought together in one coherent response.',fr:'Audiovisuel, design, web et communication réunis dans une réponse cohérente.'}},
 {title:{en:'Tailored Services',fr:'Services sur mesure'},text:{en:'Every solution is shaped around your objectives, your identity and your budget.',fr:'Chaque solution est pensée autour de vos objectifs, de votre identité et de votre budget.'}},
 {title:{en:'Strategic Communication',fr:'Communication stratégique'},text:{en:'We look beyond the image to build clear messages with lasting meaning.',fr:'Nous voyons au-delà de l’image pour construire des messages clairs et porteurs de sens.'}},
 {title:{en:'Client-Focused Approach',fr:'Approche centrée sur le client'},text:{en:'We listen, advise and support you from the first conversation to delivery.',fr:'Nous écoutons, conseillons et vous accompagnons du premier échange à la livraison.'}},
];

/* Interface strings and section copy (EN exact from the brief; FR translation to review). */
export const PROD_UI={
 en:{
  heroKicker:'Creative Production & Communication Studio',
  heroA:'Creativity That',heroB:'Connects.',heroC:'Content That',heroD:'Inspires.',
  heroLead:'We transform ideas into powerful visual experiences and meaningful communication solutions. From audiovisual production to digital strategy, we help brands tell their stories and stand out.',
  exploreServices:'Explore Our Services',startProject:'Start a Project',requestQuote:'Request a Quote',contactUs:'Contact Us',
  aboutLabel:'About our studio',aboutTitleA:'Creative Minds.',aboutPre:'',aboutBlock:'Powerful',aboutPost:'Stories.',
  aboutAlt:'Creative team in a meeting around a work table',
  aboutDesc:'At ICT.RTV, creativity meets strategy. We combine visual storytelling, digital expertise and innovative thinking to help individuals and organizations communicate with impact.',
  brandDesc:'ICT.RTV is a creative studio specializing in audiovisual production, digital communication, web development and creative solutions. We help businesses, brands, organizations and individuals build their identity, strengthen their digital presence and communicate effectively through impactful visual content and innovative strategies.',
  disciplines:['Audiovisual','Digital Communication','Graphic Design & Branding','Web Design & Development','Creative Solutions'],
  servicesLabel:'Our services',servicesTitleA:'Our',servicesTitleB:'Services.',
  servicesLead:'Five complementary areas of expertise, from the first frame to the final launch.',
  serviceExplore:'Explore service',eventJump:'Event coverage & pricing',
  webFrom:'Starting price',
  eventLabel:'Audiovisual Production · Event Coverage',eventTitleA:'Event',eventTitleB:'Coverage.',
  eventLead:'From the first arrival to the final highlight, we capture your event in pictures, videos and live streaming.',
  eventOptsLabel:'Six coverage options',eventOptionsCta:'Request a Quote · Event Coverage',
  pricingSummaryLabel:'Event coverage · Pricing',pricingSummary:'View starting prices',pricingNote:'Starting prices by event type',
  pricingTableCaption:'Starting prices by coverage option and event type, in FCFA',pricingScroll:'Swipe the table horizontally to see every event type →',
  pricingAlbumsTitle:'PHOTO ALBUMS & PRINTING',pricingAlbums:['Photo Album Design & Printing','Picture Enlargement and Printing'],
  pricingNegotiation:'Pricing upon negotiation.',
  eventDisclaimer:'All prices are starting prices and may vary depending on the nature, duration and requirements of the event. Additional services and special requests may attract additional charges. Contact us for a personalized quotation.',
  packagesLabel:'Creative packages',packagesTitle:'OUR CREATIVE PACKAGES',packagesSub:'Complete creative solutions. Designed around your ambitions.',
  packN:'Package',packTarget:'Target',packIncludes:'Includes',packCta:'Request a Quote',
  cmLabel:'Digital Communication · Community Management',cmTitleA:'Community',cmTitleB:'Management.',
  cmLead:'Build a consistent, engaging presence on social media — with one-time support or ongoing monthly management.',
  cmOneTitle:'ONE-TIME SERVICES',cmMonthTitle:'MONTHLY MANAGEMENT',cmMonthNote:'The scope of each level is defined with you according to your needs.',
  cmLevelLabel:'Level',cmCta:'Request a Quote',
  workLabel:'Portfolio',workTitleA:'Our',workTitleB:'Work.',
  workLead:'Photography, videography, event coverage, design, branding, web and digital communication.',
  workAll:'All',workFiltersLabel:'Filter portfolio by category',workSample:'Sample visual',
  workNote:'Sample visuals: stock photography from Pexels, shown while our own project gallery is being published.',
  workCountOne:'visual shown',workCountMany:'visuals shown',
  whyLabel:'Why choose ICT.RTV?',whyTitle1:'More Than a Creative Studio.',whyTitle2:'Your <span class="block">Partner</span> in Communication.',
  ctaLabel:'Start a project',ctaTitle1:'Have a Project in Mind?',ctaTitle2:"Let's Bring It to Life.",ctaDesc:'Whether you need professional visual content, a strong digital presence or a complete creative solution, ICT.RTV is ready to help.',
  back:'Production',detailLabel:'Production · Service',included:'What we offer',nextService:'Next service',allServices:'All services',
  detailCtaTitle:'Have a project like this?',detailCtaText:'Tell us what you need and we will prepare a personalised quotation.',
  notFound:'This service could not be found.',viewService:'View service',
  crPhoto:'Photo:',heroSample:'Sample visual · Pexels',sampleCredit:'Sample photography on this page: Pexels.',
 },
 fr:{
  heroKicker:'Studio de production créative & de communication',
  heroA:'Une créativité qui',heroB:'rassemble.',heroC:'Des contenus qui',heroD:'inspirent.',
  heroLead:'Nous transformons les idées en expériences visuelles fortes et en solutions de communication pertinentes. De la production audiovisuelle à la stratégie digitale, nous aidons les marques à raconter leur histoire et à se démarquer.',
  exploreServices:'Explorer nos services',startProject:'Lancer un projet',requestQuote:'Demander un devis',contactUs:'Nous contacter',
  aboutLabel:'À propos de notre studio',aboutTitleA:'Des esprits créatifs.',aboutPre:'Des',aboutBlock:'histoires',aboutPost:'fortes.',
  aboutAlt:'Équipe créative en réunion autour d’une table de travail',
  aboutDesc:'Chez ICT.RTV, la créativité rencontre la stratégie. Nous associons narration visuelle, expertise digitale et réflexion innovante pour aider les particuliers et les organisations à communiquer avec impact.',
  brandDesc:'ICT.RTV est un studio créatif spécialisé en production audiovisuelle, communication digitale, développement web et solutions créatives. Nous aidons les entreprises, les marques, les organisations et les particuliers à construire leur identité, renforcer leur présence digitale et communiquer efficacement grâce à des contenus visuels percutants et à des stratégies innovantes.',
  disciplines:['Audiovisuel','Communication digitale','Design graphique & branding','Conception & développement web','Solutions créatives'],
  servicesLabel:'Nos services',servicesTitleA:'Nos',servicesTitleB:'services.',
  servicesLead:'Cinq domaines d’expertise complémentaires, de la première image au lancement final.',
  serviceExplore:'Découvrir le service',eventJump:'Couverture d’événements & tarifs',
  webFrom:'À partir de',
  eventLabel:'Production audiovisuelle · Couverture d’événements',eventTitleA:'Couverture',eventTitleB:'d’événements.',
  eventLead:'De la première arrivée au dernier temps fort, nous capturons votre événement en photos, en vidéos et en diffusion en direct.',
  eventOptsLabel:'Six formules de couverture',eventOptionsCta:'Demander un devis · Couverture d’événements',
  pricingSummaryLabel:'Couverture d’événements · Tarifs',pricingSummary:'Consulter les prix de départ',pricingNote:'Prix de départ selon le type d’événement',
  pricingTableCaption:'Prix de départ par formule de couverture et type d’événement, en FCFA',pricingScroll:'Faites défiler le tableau horizontalement pour voir tous les types d’événements →',
  pricingAlbumsTitle:'ALBUMS PHOTO & IMPRESSION',pricingAlbums:['Conception et impression d’albums photo','Agrandissement et impression de photos'],
  pricingNegotiation:'Prix à négocier.',
  eventDisclaimer:'Tous les prix sont des prix de départ et peuvent varier selon la nature, la durée et les exigences de l’événement. Des services supplémentaires et des demandes particulières peuvent entraîner des frais additionnels. Contactez-nous pour un devis personnalisé.',
  packagesLabel:'Packs créatifs',packagesTitle:'NOS PACKS CRÉATIFS',packagesSub:'Des solutions créatives complètes. Pensées autour de vos ambitions.',
  packN:'Pack',packTarget:'Cible',packIncludes:'Inclus',packCta:'Demander un devis',
  cmLabel:'Communication digitale · Gestion de communauté',cmTitleA:'Gestion de',cmTitleB:'communauté.',
  cmLead:'Construisez une présence cohérente et engageante sur les réseaux sociaux, avec un accompagnement ponctuel ou une gestion mensuelle continue.',
  cmOneTitle:'SERVICES PONCTUELS',cmMonthTitle:'GESTION MENSUELLE',cmMonthNote:'Le périmètre de chaque niveau est défini avec vous selon vos besoins.',
  cmLevelLabel:'Niveau',cmCta:'Demander un devis',
  workLabel:'Portfolio',workTitleA:'Nos',workTitleB:'réalisations.',
  workLead:'Photographie, vidéo, couverture d’événements, design, branding, web et communication digitale.',
  workAll:'Tout',workFiltersLabel:'Filtrer le portfolio par catégorie',workSample:'Visuel d’exemple',
  workNote:'Visuels d’exemple : photographies de banque d’images Pexels, affichées en attendant la publication de nos propres projets.',
  workCountOne:'visuel affiché',workCountMany:'visuels affichés',
  whyLabel:'Pourquoi choisir ICT.RTV ?',whyTitle1:'Plus qu’un studio créatif.',whyTitle2:'Votre <span class="block">partenaire</span> en communication.',
  ctaLabel:'Lancer un projet',ctaTitle1:'Un projet en tête ?',ctaTitle2:'Donnons-lui vie.',ctaDesc:'Que vous ayez besoin de contenus visuels professionnels, d’une présence digitale forte ou d’une solution créative complète, ICT.RTV est prêt à vous aider.',
  back:'Production',detailLabel:'Production · Service',included:'Ce que nous proposons',nextService:'Service suivant',allServices:'Tous les services',
  detailCtaTitle:'Un projet de ce type ?',detailCtaText:'Dites-nous ce dont vous avez besoin et nous préparerons un devis personnalisé.',
  notFound:'Ce service est introuvable.',viewService:'Voir le service',
  crPhoto:'Photo :',heroSample:'Visuel d’exemple · Pexels',sampleCredit:'Photographies d’exemple sur cette page : Pexels.',
 },
} satisfies Record<Lang,Record<string,unknown>>;
export type ProdUI=typeof PROD_UI['en'];
