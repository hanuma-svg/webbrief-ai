import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { WebBriefWorkspace } from "@/components/WebBriefWorkspace";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <WebBriefWorkspace />
      <Footer />
    </div>
  );
}
