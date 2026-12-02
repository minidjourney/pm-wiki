import type { Metadata } from "next";
import ComparePage from "@/components/models/ComparePage";
export const metadata:Metadata={robots:{index:false,follow:true},alternates:null};
export default function Page(){return <ComparePage />;}
