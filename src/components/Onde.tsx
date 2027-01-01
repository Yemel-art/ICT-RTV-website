/* L'onde (DA v3 « Signal », voir DESIGN.md) : filet gradué de petits traits avec un repère violet,
   écho du cadran d'un tuner radio et des lignes de construction de la marque. Un par grande section. */
export default function Onde({wide=false}:{wide?:boolean}){return <div className={'onde'+(wide?' is-wide':'')} aria-hidden="true"/>}
