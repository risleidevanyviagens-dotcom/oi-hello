import { describe,expect,it } from "vitest";
import { calculate,initialPricing } from "../lib/pricing";
const example={...initialPricing,materials:[{name:"Papel",paid:"30",bought:"100",unit:"folhas",used:"10"}],minutes:"30",hourly:"20",energy:"2",fixed:"3",other:"1",waste:"10",card:"5",platform:"5",current:"20",discount:"50"};
describe("Precificação",()=>{
 it("calcula materiais, mão de obra, taxas e margem",()=>{
 const r=calculate(example)!;
 expect(r.materials).toBe(3);expect(r.labor).toBe(10);expect(r.cost).toBeCloseTo(19.3);expect(r.minimum).toBe(21.45);expect(r.price).toBe(32.17);expect(r.regular.profit).toBeCloseTo(9.653);expect(r.regular.margin).toBeGreaterThanOrEqual(30);
 });
 it("identifica prejuízo no preço atual e desconto",()=>{const r=calculate(example)!;expect(r.current.profit).toBeLessThan(0);expect(r.discounted.profit).toBeLessThan(0);expect(r.wholesaleTotal).toBeCloseTo(38.66);});
 it("rejeita valores inválidos",()=>{expect(calculate({...example,margin:"90"})).toBeNull();expect(calculate({...example,quantity:"1.5"})).toBeNull();expect(calculate({...example,materials:[{...example.materials[0],bought:"0"}]})).toBeNull();expect(calculate({...example,discount:"101"})).toBeNull();});
});
