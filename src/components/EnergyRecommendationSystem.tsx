import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { MapPin, Zap, DollarSign, Leaf, Sun, Wind, Droplets, Shuffle, Database, IndianRupee } from "lucide-react";
// Replaced Supabase with a Java backend call
import heroImage from "@/assets/hero-renewable-energy.jpg";

type UsageType = "household" | "agriculture" | "industry";
type EnergySource = "solar" | "wind" | "hydro" | "hybrid" | "grid";

interface GeoData {
  sunlightHours: number;
  windSpeed: number;
  rainfall: number;
  subsidyRate: number;
  gridCost: number;
}

interface EnergyRecommendation {
  source: EnergySource;
  efficiency: number;
  costSavings: number;
  roiYears: number;
  co2Reduction: number;
  initialCost: number;
  reasoning: string;
  resourceScore: number;
  viableSources: Array<{
    source: EnergySource;
    viable: boolean;
    score: number;
    efficiency: number;
  }>;
}

export const EnergyRecommendationSystem = () => {
  const [step, setStep] = useState(1);
  const [location, setLocation] = useState("");
  const [usageType, setUsageType] = useState<UsageType | "">("");
  const [geoData, setGeoData] = useState<GeoData>({
    sunlightHours: 0,
    windSpeed: 0,
    rainfall: 0,
    subsidyRate: 0,
    gridCost: 0
  });
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<EnergyRecommendation | null>(null);
  const { toast } = useToast();

  const fetchGeoData = async () => {
    if (!location || !usageType) {
      toast({
        title: "Missing Information",
        description: "Please provide location and usage type",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081';
      const response = await fetch(`${baseUrl}/api/geo-data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location })
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Request failed with status ${response.status}`);
      }

  const { geoData, analysis } = await response.json();

      if (geoData) {
        // store optional AI analysis string if backend provided it
        try { if (analysis) localStorage.setItem('geoAnalysis', analysis); } catch (e) {}
        setGeoData(geoData);
        // persist location and geoData so other parts of the app (chat) can use it
        try { localStorage.setItem('location', location); localStorage.setItem('geoData', JSON.stringify(geoData)); } catch(e) {}
        setStep(3);
        toast({
          title: "Geo Data Fetched",
          description: "AI has analyzed your location and retrieved geo-specific data",
        });
      } else {
        throw new Error('No geo data received');
      }
    } catch (error) {
      console.error('Error fetching geo data:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : 'Failed to fetch geo data',
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // AI recommendation logic using collected geo data
  const calculateRecommendation = (geoData: GeoData, usage: UsageType): EnergyRecommendation => {
    const usageMultiplier = {
      household: 1,
      agriculture: 1.8,
      industry: 3.2
    }[usage];

    // Define minimum viability thresholds for each energy source
    const viabilityThresholds = {
      solar: { minSunlightHours: 4.5, minEfficiency: 60 },
      wind: { minWindSpeed: 8, minEfficiency: 50 },
      hydro: { minRainfall: 800, minEfficiency: 40 },
      hybrid: { minCombinedScore: 15, minEfficiency: 70 },
      grid: { minEfficiency: 80 }
    };

    // Calculate individual source viability and scores
    const solarViable = geoData.sunlightHours >= viabilityThresholds.solar.minSunlightHours;
    const windViable = geoData.windSpeed >= viabilityThresholds.wind.minWindSpeed;
    const hydroViable = geoData.rainfall >= viabilityThresholds.hydro.minRainfall;

    // Strong resource thresholds
    const solarStrong = geoData.sunlightHours >= 6.5; // strong sun
    const windStrong = geoData.windSpeed >= 14; // strong wind

    // Balance factor between solar and wind (discourage hybrid when unbalanced)
    const sunWindGap = Math.abs(geoData.sunlightHours - geoData.windSpeed / 2); // normalize wind ~2x scale
    const balanced = sunWindGap <= 2.5; // must be reasonably balanced to justify hybrid

    // Hybrid is viable only when both are viable, both are strong, and reasonably balanced
    let hybridViable = solarViable && windViable && solarStrong && windStrong && balanced;

    const sources = [
      {
        source: "solar" as EnergySource,
        viable: solarViable,
        efficiency: solarViable ? Math.min(95, Math.max(60, geoData.sunlightHours * 6 + 30)) : 0,
        score: solarViable ? geoData.sunlightHours * 12 + (geoData.subsidyRate * 0.5) : 0,
        priority: 1
      },
      {
        source: "wind" as EnergySource,
        viable: windViable,
        efficiency: windViable ? Math.min(95, Math.max(50, geoData.windSpeed * 3 + 40)) : 0,
        score: windViable ? geoData.windSpeed * 10 + (geoData.subsidyRate * 0.3) : 0,
        priority: 2
      },
      {
        source: "hydro" as EnergySource,
        viable: hydroViable,
        efficiency: hydroViable ? Math.min(90, Math.max(40, geoData.rainfall / 25 + 35)) : 0,
        score: hydroViable ? geoData.rainfall / 30 + (geoData.subsidyRate * 0.4) : 0,
        priority: 3
      },
      {
        source: "hybrid" as EnergySource,
        viable: hybridViable,
        efficiency: hybridViable ? Math.min(96, Math.max(70, (geoData.sunlightHours * 3.5) + (geoData.windSpeed * 1.8) + 20)) : 0,
        // Lower hybrid base weight and add balance penalty so it doesn't dominate
        score: hybridViable ? ((geoData.sunlightHours + geoData.windSpeed) * 6.5 - Math.max(0, (sunWindGap - 1) * 4)) + (geoData.subsidyRate * 0.5) : 0,
        priority: 4
      },
      {
        source: "grid" as EnergySource,
        viable: true, // Always viable as fallback
        efficiency: 85,
        score: Math.max(10, 100 - geoData.gridCost * 8), // Higher grid cost = lower score
        priority: 5
      }
    ];

    // Dominance rule: if one resource is clearly superior, de-prioritize hybrid
    const solarEntry = sources.find(s => s.source === 'solar')!;
    const windEntry = sources.find(s => s.source === 'wind')!;
    const hybridEntry = sources.find(s => s.source === 'hybrid')!;
    const dominanceRatio = 1.25; // 25% better is considered dominant
    if (hybridEntry.viable) {
      if (solarEntry.viable && solarEntry.score > windEntry.score * dominanceRatio) {
        hybridEntry.score -= 15; // nudge toward solar
      } else if (windEntry.viable && windEntry.score > solarEntry.score * dominanceRatio) {
        hybridEntry.score -= 15; // nudge toward wind
      }
    }

    // Filter viable sources and sort by score (highest first), then by priority (lowest first)
    const viableSources = sources
      .filter(source => source.viable)
      .sort((a, b) => {
        if (Math.abs(a.score - b.score) < 5) {
          return a.priority - b.priority; // If scores are close, prefer lower priority (more specific)
        }
        return b.score - a.score; // Otherwise, prefer higher score
      });

    const bestSource = viableSources[0];

    // Generate reasoning based on the selected source and resource data
    const generateReasoning = (source: typeof bestSource, geoData: GeoData) => {
      const reasons = [];
      
      switch (source.source) {
        case "solar":
          reasons.push(`Excellent solar potential with ${geoData.sunlightHours} hours of daily sunlight`);
          if (geoData.subsidyRate > 20) reasons.push(`High government subsidy of ${geoData.subsidyRate}% makes it cost-effective`);
          reasons.push(`Solar panels will generate ${source.efficiency}% efficiency in your location`);
          break;
        case "wind":
          reasons.push(`Strong wind resources with ${geoData.windSpeed} km/h average wind speed`);
          if (geoData.subsidyRate > 15) reasons.push(`Government support with ${geoData.subsidyRate}% subsidy available`);
          reasons.push(`Wind turbines will achieve ${source.efficiency}% efficiency in your area`);
          break;
        case "hydro":
          reasons.push(`Adequate rainfall of ${geoData.rainfall}mm annually for hydroelectric generation`);
          if (geoData.subsidyRate > 25) reasons.push(`Generous ${geoData.subsidyRate}% subsidy for hydro projects`);
          reasons.push(`Hydro system will operate at ${source.efficiency}% efficiency`);
          break;
        case "hybrid":
          reasons.push(`Both solar (${geoData.sunlightHours}h) and wind (${geoData.windSpeed}km/h) resources are strong`);
          reasons.push(`Hybrid system maximizes energy generation with ${source.efficiency}% efficiency`);
          if (geoData.subsidyRate > 20) reasons.push(`Comprehensive ${geoData.subsidyRate}% subsidy for hybrid installations`);
          break;
        case "grid":
          reasons.push(`Renewable energy resources are insufficient for standalone systems`);
          reasons.push(`Grid electricity at ₹${geoData.gridCost}/unit is the most practical option`);
          reasons.push(`Consider future renewable additions as technology improves`);
          break;
      }
      
      return reasons.join(". ") + ".";
    };

    const baseCost = 50000 * usageMultiplier;
    const subsidyDiscount = (geoData.subsidyRate / 100) * baseCost;
    
    return {
      source: bestSource.source,
      efficiency: bestSource.efficiency,
      costSavings: Math.round((geoData.gridCost * 12 * usageMultiplier * 365) - (baseCost - subsidyDiscount) / 10),
      roiYears: Math.round((baseCost - subsidyDiscount) / (geoData.gridCost * 12 * usageMultiplier * 365 / 10)),
      co2Reduction: Math.round(2.5 * usageMultiplier * 365),
      initialCost: Math.round(baseCost - subsidyDiscount),
      reasoning: generateReasoning(bestSource, geoData),
      resourceScore: bestSource.score,
      viableSources: sources.map(s => ({
        source: s.source,
        viable: s.viable,
        score: s.score,
        efficiency: s.efficiency
      }))
    };
  };

  const handleAnalyze = async () => {
    // Validate all required data is collected. Use Number.isFinite so 0 is accepted (subsidy can be 0).
    const missing = !location || !usageType || !Number.isFinite(geoData.sunlightHours) || !Number.isFinite(geoData.windSpeed) ||
      !Number.isFinite(geoData.rainfall) || !Number.isFinite(geoData.subsidyRate) || !Number.isFinite(geoData.gridCost);

    if (missing) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required geo-data fields",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    
    // Call backend to get AI-generated recommendation (which will call local LM)
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081';
      const payload = { location, usageType, geoData };
      const resp = await fetch(`${baseUrl}/api/energy-recommendation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(text || `Request failed with status ${resp.status}`);
      }

      const recJson = await resp.json();
      // recJson is expected to be the AI-produced recommendation object
      setRecommendation(recJson as EnergyRecommendation);
      setStep(4);
      toast({ title: "AI Analysis Complete", description: `Recommended: ${recJson.source}` });
    } catch (err) {
      console.error('Error requesting recommendation:', err);
      toast({ title: 'Error', description: err instanceof Error ? err.message : String(err), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const getEnergyIcon = (source: EnergySource) => {
    switch (source) {
      case "solar": return <Sun className="w-6 h-6 text-energy-solar" />;
      case "wind": return <Wind className="w-6 h-6 text-energy-wind" />;
      case "hydro": return <Droplets className="w-6 h-6 text-energy-hydro" />;
      case "hybrid": return <Shuffle className="w-6 h-6 text-energy-hybrid" />;
      default: return <Zap className="w-6 h-6 text-energy-grid" />;
    }
  };

  const getEnergyColor = (source: EnergySource) => {
    switch (source) {
      case "solar": return "border-energy-solar bg-energy-solar/10";
      case "wind": return "border-energy-wind bg-energy-wind/10";
      case "hydro": return "border-energy-hydro bg-energy-hydro/10";
      case "hybrid": return "border-energy-hybrid bg-energy-hybrid/10";
      default: return "border-energy-grid bg-energy-grid/10";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center z-0"
          style={{ backgroundImage: `url(${heroImage})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/70 to-background/95 z-10" />
        
        <div className="relative z-20 container mx-auto px-4 py-20">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-5xl font-bold mb-6 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              AI-Powered Renewable Energy Recommendation System
            </h1>
            <p className="text-xl text-muted-foreground mb-8 leading-relaxed">
              Get personalized renewable energy recommendations based on your location, usage type, and local conditions.
              Make smarter, sustainable energy decisions with our geo-intelligent analysis.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          
          {/* Step Indicator */}
          <div className="flex items-center justify-center mb-12">
            {[1, 2, 3, 4].map((stepNum) => (
              <div key={stepNum} className="flex items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold ${
                  step >= stepNum 
                    ? 'bg-primary text-primary-foreground' 
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {stepNum}
                </div>
                {stepNum < 4 && (
                  <div className={`w-20 h-1 mx-2 ${
                    step > stepNum ? 'bg-primary' : 'bg-muted'
                  }`} />
                )}
              </div>
            ))}
          </div>

          {/* Step 1: Location Input */}
          {step === 1 && (
            <Card className="shadow-lg border-0 bg-gradient-card backdrop-blur">
              <CardHeader className="text-center">
                <CardTitle className="flex items-center justify-center gap-2 text-2xl">
                  <MapPin className="w-6 h-6 text-primary" />
                  Enter Your Location
                </CardTitle>
                <CardDescription className="text-base">
                  Provide your city, pincode, or coordinates for accurate geo-specific analysis
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium">Location</Label>
                  <Input
                    id="location"
                    placeholder="e.g., Mumbai, 400001 or 19.0760, 72.8777"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="h-12 text-base"
                  />
                </div>
                <Button 
                  onClick={() => setStep(2)} 
                  disabled={!location}
                  className="w-full h-12 text-base bg-gradient-primary hover:shadow-glow transition-all duration-300"
                >
                  Continue to Usage Type
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Step 2: Usage Type Selection */}
          {step === 2 && (
            <Card className="shadow-lg border-0 bg-gradient-card backdrop-blur">
              <CardHeader className="text-center">
                <CardTitle className="flex items-center justify-center gap-2 text-2xl">
                  <Zap className="w-6 h-6 text-primary" />
                  Select Usage Type
                </CardTitle>
                <CardDescription className="text-base">
                  Choose your energy consumption category for personalized recommendations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="usage" className="text-sm font-medium">Usage Category</Label>
                  <Select value={usageType} onValueChange={(value) => setUsageType(value as UsageType)}>
                    <SelectTrigger className="h-12 text-base">
                      <SelectValue placeholder="Select your usage type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="household">Household (Residential)</SelectItem>
                      <SelectItem value="agriculture">Agriculture (Farming)</SelectItem>
                      <SelectItem value="industry">Industry (Commercial)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex gap-4">
                  <Button 
                    variant="outline" 
                    onClick={() => setStep(1)}
                    className="flex-1 h-12"
                  >
                    Back
                  </Button>
                  <Button 
                    onClick={fetchGeoData}
                    disabled={!usageType || loading}
                    className="flex-1 h-12 bg-gradient-primary hover:shadow-glow transition-all duration-300"
                  >
                    {loading ? "Fetching Geo Data..." : "Fetch Geo Data with AI"}
                  </Button>
                </div>
                
                {loading && (
                  <div className="space-y-3">
                    <div className="text-center text-sm text-muted-foreground">
                      AI is analyzing geo-specific data for {location}...
                    </div>
                    <Progress value={66} className="h-2" />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 3: Geo Data Collection */}
          {step === 3 && (
            <Card className="shadow-lg border-0 bg-gradient-card backdrop-blur">
              <CardHeader className="text-center">
                <CardTitle className="flex items-center justify-center gap-2 text-2xl">
                  <Database className="w-6 h-6 text-primary" />
                  Collect Geo-Specific Data
                </CardTitle>
                <CardDescription className="text-base">
                  Enter the geo-specific data for your location to get accurate recommendations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="sunlight" className="text-sm font-medium flex items-center gap-2">
                      <Sun className="w-4 h-4 text-energy-solar" />
                      Average Sunlight Hours (per day)
                    </Label>
            <Input
                      id="sunlight"
                      type="number"
                      min="0"
                      max="24"
                      step="0.1"
                      placeholder="e.g., 7.5"
              value={geoData.sunlightHours ?? ""}
              onChange={(e) => setGeoData({...geoData, sunlightHours: parseFloat(e.target.value) || 0})}
                      className="h-12"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="wind" className="text-sm font-medium flex items-center gap-2">
                      <Wind className="w-4 h-4 text-energy-wind" />
                      Average Wind Speed (km/h)
                    </Label>
                    <Input
                      id="wind"
                      type="number"
                      min="0"
                      step="0.1"
                      placeholder="e.g., 15.2"
                      value={geoData.windSpeed ?? ""}
                      onChange={(e) => setGeoData({...geoData, windSpeed: parseFloat(e.target.value) || 0})}
                      className="h-12"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="rainfall" className="text-sm font-medium flex items-center gap-2">
                      <Droplets className="w-4 h-4 text-energy-hydro" />
                      Annual Rainfall (mm)
                    </Label>
                    <Input
                      id="rainfall"
                      type="number"
                      min="0"
                      placeholder="e.g., 1200"
                      value={geoData.rainfall ?? ""}
                      onChange={(e) => setGeoData({...geoData, rainfall: parseFloat(e.target.value) || 0})}
                      className="h-12"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subsidy" className="text-sm font-medium flex items-center gap-2">
                      <Leaf className="w-4 h-4 text-success" />
                      Government Subsidy Rate (%)
                    </Label>
                    <Input
                      id="subsidy"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      placeholder="e.g., 30"
                      // allow 0 as a valid subsidy value (use nullish coalescing so 0 is displayed)
                      value={geoData.subsidyRate ?? ""}
                      onChange={(e) => setGeoData({...geoData, subsidyRate: parseFloat(e.target.value) || 0})}
                      className="h-12"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="gridCost" className="text-sm font-medium flex items-center gap-2">
                      <IndianRupee className="w-4 h-4 text-energy-grid" />
                      Electricity Board (EB) Cost (₹ per unit)
                    </Label>
                    <Input
                      id="gridCost"
                      type="number"
                      min="0"
                      step="0.1"
                      placeholder="e.g., 8.5"
                      value={geoData.gridCost ?? ""}
                      onChange={(e) => setGeoData({...geoData, gridCost: parseFloat(e.target.value) || 0})}
                      className="h-12"
                    />
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <Button 
                    variant="outline" 
                    onClick={() => setStep(2)}
                    className="flex-1 h-12"
                  >
                    Back
                  </Button>
                  <Button 
                    onClick={handleAnalyze}
                    // Use Number.isFinite checks so subsidyRate === 0 is accepted
                    disabled={loading || !Number.isFinite(geoData.sunlightHours) || !Number.isFinite(geoData.windSpeed) ||
                             !Number.isFinite(geoData.rainfall) || !Number.isFinite(geoData.subsidyRate) || !Number.isFinite(geoData.gridCost)}
                    className="flex-1 h-12 bg-gradient-primary hover:shadow-glow transition-all duration-300"
                  >
                    {loading ? "Analyzing..." : "Run AI Analysis"}
                  </Button>
                </div>
                
                {loading && (
                  <div className="space-y-3">
                    <div className="text-center text-sm text-muted-foreground">
                      Processing geo-intelligent analysis...
                    </div>
                    <Progress value={75} className="h-2" />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 4: Results */}
          {step === 4 && recommendation && (
            <div className="space-y-6">
              {/* Main Recommendation */}
              <Card className={`shadow-lg border-2 ${getEnergyColor(recommendation.source)}`}>
                <CardHeader className="text-center">
                  <CardTitle className="flex items-center justify-center gap-3 text-3xl">
                    {getEnergyIcon(recommendation.source)}
                    Recommended: {recommendation.source.charAt(0).toUpperCase() + recommendation.source.slice(1)} Energy
                  </CardTitle>
                  <CardDescription className="text-lg">
                    Best match for {location} • {usageType} usage
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-primary">{recommendation.efficiency}%</div>
                      <div className="text-sm text-muted-foreground">Efficiency Rating</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-success">₹{recommendation.costSavings.toLocaleString()}</div>
                      <div className="text-sm text-muted-foreground">Annual Savings</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-accent">{recommendation.roiYears} years</div>
                      <div className="text-sm text-muted-foreground">ROI Timeline</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-success">{recommendation.co2Reduction} kg</div>
                      <div className="text-sm text-muted-foreground">CO₂ Reduced/Year</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Why This Recommendation */}
              <Card className="shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Leaf className="w-5 h-5 text-success" />
                    Why this recommendation
                  </CardTitle>
                  <CardDescription>
                    Based on local resources, subsidies, and EB cost
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-sm text-muted-foreground leading-relaxed">
                    {recommendation.reasoning}
                  </div>

                  <div className="mt-4">
                    <div className="text-sm font-semibold mb-2">Resource comparison</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {recommendation.viableSources.map((s) => (
                        <div key={s.source} className={`flex items-center justify-between rounded-md border p-3 ${getEnergyColor(s.source)}`}>
                          <div className="flex items-center gap-2">
                            {getEnergyIcon(s.source)}
                            <span className="font-medium capitalize">{s.source}</span>
                            {!s.viable && (
                              <Badge variant="secondary" className="ml-2">Not viable</Badge>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-muted-foreground">Score</div>
                            <div className="font-semibold">{Math.round(s.score)}</div>
                            {s.viable && (
                              <div className="text-xs text-muted-foreground">Eff: {Math.round(s.efficiency)}%</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Cost Analysis */}
              <Card className="shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-primary" />
                    Cost Analysis
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Initial Investment</span>
                    <span className="font-semibold">₹{recommendation.initialCost.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Annual Savings</span>
                    <span className="font-semibold text-success">₹{recommendation.costSavings.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Payback Period</span>
                    <span className="font-semibold">{recommendation.roiYears} years</span>
                  </div>
                </CardContent>
              </Card>

              {/* Environmental Impact */}
              <Card className="shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Leaf className="w-5 h-5 text-success" />
                    Environmental Impact
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-success text-xl">{recommendation.co2Reduction} kg CO₂/year</div>
                      <div className="text-sm text-muted-foreground">Carbon footprint reduction</div>
                    </div>
                    <Badge variant="secondary" className="bg-success/10 text-success border-success/20">
                      Eco-Friendly Choice
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              <Button 
                onClick={() => {
                  setStep(1); 
                  setRecommendation(null);
                  setGeoData({
                    sunlightHours: 0,
                    windSpeed: 0,
                    rainfall: 0,
                    subsidyRate: 0,
                    gridCost: 0
                  });
                  setLocation("");
                  setUsageType("");
                }} 
                variant="outline"
                className="w-full h-12"
              >
                Start New Analysis
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};