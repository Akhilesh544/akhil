import { EnergyRecommendationSystem } from "@/components/EnergyRecommendationSystem";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const Index = () => {
  return (
    <div className="relative">
      <div className="fixed top-4 right-4 z-50">
        <Button asChild>
          <Link to="/chat">Open Chat Assistant</Link>
        </Button>
      </div>
      <EnergyRecommendationSystem />
    </div>
  );
};

export default Index;
