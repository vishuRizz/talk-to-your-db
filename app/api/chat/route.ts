import { NextRequest, NextResponse } from 'next/server';

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export async function POST(request: NextRequest) {
  try {
    const { prompt, systemMessage, temperature = 0.7, maxOutputTokens = 512, context = [] } = await request.json();

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt is required and must be a string' }, { status: 400 });
    }

    if (!process.env.MISTRAL_API_KEY) {
      return NextResponse.json({ error: 'MISTRAL_API_KEY is not configured' }, { status: 500 });
    }

    const messages: ChatMessage[] = [];

    if (systemMessage) {
      messages.push({ role: 'system', content: systemMessage });
    }

    if (context.length) {
      // Assuming context is already valid { role, content } objects
      messages.push(...context as ChatMessage[]);
    }

    messages.push({ role: 'user', content: prompt });

    const resp = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.MISTRAL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mistral-medium",
        messages,
        temperature,
        max_tokens: maxOutputTokens,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Mistral API error: ${errText}`);
    }

    const data = await resp.json();
    const text = data.choices?.[0]?.message?.content || "";

    return NextResponse.json({
      response: text,
      success: true,
    });

  } catch (error) {
    console.error('Error calling Mistral API:', error);

    return NextResponse.json(
      {
        error: 'Failed to generate response from Mistral',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
