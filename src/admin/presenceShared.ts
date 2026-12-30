/* Présence & rapports (v1.6, lot 3) : types et libellés partagés entre Présence, Rapports et Tableau de bord. */
import type {Pole} from './teamShared';

export const ACTIVITY_TYPES=['enquete','interview','tournage','montage','graphisme','recherche','reunion','autre'] as const;
export type ActivityType=typeof ACTIVITY_TYPES[number];
export const ACTIVITY_LABELS:Record<ActivityType,string>={enquete:'Enquête terrain',interview:'Interview',tournage:'Tournage',montage:'Montage',graphisme:'Graphisme',recherche:'Recherche',reunion:'Réunion',autre:'Autre'};

export type PresenceStatus='active'|'declared'|'inactive';
export const PRESENCE_STATUS:Record<PresenceStatus,string>={active:'Actif',declared:'Activité déclarée',inactive:'Inactif'};

export type PresenceDay={day:string;points:number;count:number;level:number;declared:boolean;auto:boolean};
export type MemberLite={id:number;displayName:string;pole:Pole|null;role:'admin'|'intern'};
export type Contribution={id:number;userId:number;author:string;type:string;typeLabel:string;source:'auto'|'declare';refType:string|null;refId:number;label:string;points:number;day:string;createdAt:string};
export type DeclaredActivity={id:number;userId:number;author:string;type:ActivityType;typeLabel:string;label:string;projectId:number|null;projectName:string|null;note:string;day:string;createdAt:string};
export type PresenceResponse={
 scope:'me'|'user'|'team';userId:number|null;from:string;to:string;
 days:PresenceDay[];
 summary:{activeDays:number;totalPoints:number;declaredDays:number;currentStreak:number;longestStreak:number;todayStatus:PresenceStatus;todayPoints:number};
 recent:Contribution[];activities:DeclaredActivity[];members:MemberLite[];
 rules:{points:Record<string,number>;caps:Record<string,number>};
};

export const CONTRIB_POINTS:Record<string,string>={
 item_created:'Créer un contenu — 1 pt',item_updated:'Modifier un contenu — 1 pt (1 fois par contenu et par jour)',item_submitted:'Envoyer un contenu à validation — 2 pts',
 item_published:'Publier un contenu — 3 pts (crédités à l’auteur)',media_added:'Livrer un média (image) — 2 pts',task_done:'Terminer une tâche — 2 pts',
 task_commented:'Commenter une tâche — 1 pt (3 commentaires comptés par jour au maximum)',declared:'Activité déclarée — 1 pt (2 activités comptées par jour au maximum)',
};
