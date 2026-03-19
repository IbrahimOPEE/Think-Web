import { HeroWave } from "@/components/ui/ai-input-hero";

const Index = () => {
  const handlePromptSubmit = (value: string) => {
    console.log("User prompt submitted:", value);
    // Navigation logic removed as all other pages have been deleted
  };

  return <HeroWave onPromptSubmit={handlePromptSubmit} />;
};

export default Index;
