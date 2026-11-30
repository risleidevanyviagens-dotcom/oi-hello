export type Material = { name:string; paid:string; bought:string; unit:string; used:string };
export type Pricing = { materials:Material[]; base:string; minutes:string; hourly:string; energy:string; fixed:string; other:string; waste:string; card:string; platform:string; margin:string; current:string; discount:string; wholesale:string; quantity:string };
export const initialPricing: Pricing = {materials:[],base:"0",minutes:"0",hourly:"0",energy:"0",fixed:"0",other:"0",waste:"0",card:"0",platform:"0",margin:"30",current:"0",discount:"10",wholesale:"20",quantity:"10"};
export function calculate(p:Pricing) {
 const nums=[p.base,p.minutes,p.hourly,p.energy,p.fixed,p.other,p.waste,p.card,p.platform,p.margin,p.current,p.discount,p.wholesale,p.quantity];
 if(nums.some(x=>x.trim()===""||!Number.isFinite(Number(x))||Number(x)<0)) return null;
 if(p.materials.some(m=>!m.name.trim()||[m.paid,m.bought,m.used].some(x=>x.trim()===""||!Number.isFinite(Number(x))||Number(x)<0)||Number(m.bought)<=0))return null;
 const materials=p.materials.reduce((sum,m)=>sum+Number(m.paid)*Number(m.used)/Number(m.bought),0);
 const labor=Number(p.minutes)*Number(p.hourly)/60;
 const cost=materials*(1+Number(p.waste)/100)+labor+Number(p.base)+Number(p.energy)+Number(p.fixed)+Number(p.other);
 const fees=(Number(p.card)+Number(p.platform))/100, margin=Number(p.margin)/100;
 if(fees+margin>=1||Number(p.discount)>100||Number(p.wholesale)>100||Number(p.quantity)<1||!Number.isInteger(Number(p.quantity))||!Number.isFinite(cost))return null;
 const minimum=Math.ceil(cost/(1-fees)*100-1e-9)/100;
 const price=Math.ceil(cost/(1-fees-margin)*100-1e-9)/100;
 const evaluate=(sale:number)=>({sale,profit:sale*(1-fees)-cost,margin:sale>0?(sale*(1-fees)-cost)/sale*100:0});
 const discounted=evaluate(Math.round(price*(1-Number(p.discount)/100)*100)/100);
 const wholesale=evaluate(Math.round(price*(1-Number(p.wholesale)/100)*100)/100);
 return {materials,labor,cost,minimum,price,regular:evaluate(price),current:evaluate(Number(p.current)),discounted,wholesale,wholesaleTotal:wholesale.profit*Number(p.quantity),markup:cost>0?(price/cost-1)*100:0};
}
