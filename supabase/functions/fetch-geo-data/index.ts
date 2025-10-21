import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { location } = await req.json();
    
    if (!location) {
      return new Response(
        JSON.stringify({ error: 'Location is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    console.log('Fetching geo data for location:', location);

    const systemPrompt = `You are a geo-data expert specializing in renewable energy analysis. 
Given a location, you provide accurate estimates of:
- Average sunlight hours per day (0-12 range, considering seasonal variations)
- Average wind speed in km/h (typical for that region)
- Annual rainfall in mm
- Government subsidy rate for renewable energy in that region (0-100%)
- Electricity Board (EB) cost per unit in ₹ (Indian Rupees)

Provide realistic data based on the location's climate, geography, and regional policies.
If it's an Indian location, use actual state-specific subsidy rates and EB costs.
Respond ONLY with valid JSON in this exact format:
{
  "sunlightHours": <number>,
  "windSpeed": <number>,
  "rainfall": <number>,
  "subsidyRate": <number>,
  "gridCost": <number>
}`;

    const userPrompt = `Provide geo-specific renewable energy data for this location: ${location}

Return only the JSON object with the five required fields. No additional text.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    
    if (!content) {
      throw new Error('No content in AI response');
    }

    console.log('AI Response:', content);

    // Parse the JSON response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Could not extract JSON from AI response');
    }

    const geoData = JSON.parse(jsonMatch[0]);

    // Validate the data structure
    if (
      typeof geoData.sunlightHours !== 'number' ||
      typeof geoData.windSpeed !== 'number' ||
      typeof geoData.rainfall !== 'number' ||
      typeof geoData.subsidyRate !== 'number' ||
      typeof geoData.gridCost !== 'number'
    ) {
      throw new Error('Invalid data structure from AI');
    }

    console.log('Parsed geo data:', geoData);

    return new Response(
      JSON.stringify({ geoData }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in fetch-geo-data function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
