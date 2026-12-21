import Room from "@/app/components/Room"
export default async function Creator({params}:{params:Promise<{creatorId:string}>}){
 const {creatorId}=await params;
 return <Room host={creatorId}/>
}
