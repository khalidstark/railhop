import { LangProvider } from "@/components/Lang";
import SmoothScroll from "@/components/SmoothScroll";
import Nav from "@/components/Nav";
import GlobeStory from "@/components/GlobeStory";
import Handoff from "@/components/Handoff";
import CityStage from "@/components/CityStage";
import Solution from "@/components/Solution";
import AppDemo from "@/components/AppDemo";
import Business from "@/components/Business";
import Cta from "@/components/Cta";

export default function Page() {
  return (
    <LangProvider>
      <SmoothScroll />
      <Nav />
      <main id="top">
        <GlobeStory />
        <Handoff />
        <CityStage />
        <div className="after">
          <Solution />
          <AppDemo />
          <Business />
        </div>
        <Cta />
      </main>
    </LangProvider>
  );
}
