import { cookies } from "next/headers";
import Terminal from "@/components/terminal/Terminal";

export default async function Home() {
  const saved = (await cookies()).get("language")?.value;
  return <Terminal language={saved === "sl" ? "sl" : "en"} />;
}
