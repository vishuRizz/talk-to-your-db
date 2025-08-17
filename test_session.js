// Simple test script to verify session management
async function testSession() {
  const fetch = (await import("node-fetch")).default;
  const baseUrl = "http://localhost:3000";

  // Simple cookie jar
  let cookies = "";

  const fetchWithCookies = async (url, options = {}) => {
    const headers = { ...options.headers };
    if (cookies) {
      headers.Cookie = cookies;
    }

    const response = await fetch(url, { ...options, headers });

    // Extract cookies from response
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) {
      const sessionMatch = setCookie.match(/db-session=([^;]+)/);
      if (sessionMatch) {
        cookies = `db-session=${sessionMatch[1]}`;
        console.log("Cookie extracted:", cookies);
      }
    }

    return response;
  };

  console.log("Testing session management...\n");

  try {
    // Test 1: Check session status without connection
    console.log("1. Testing session status without connection...");
    const sessionResponse = await fetchWithCookies(`${baseUrl}/api/session`);
    const sessionData = await sessionResponse.json();
    console.log("Session status:", sessionData);
    console.log("Expected: valid: false\n");

    // Test 2: Connect to database
    console.log("2. Testing database connection...");
    const connectionString =
      "postgresql://postgres.xdiysbhczbixcnzugphh:6eWREcsmcgc3k7t5@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres";

    const connectResponse = await fetchWithCookies(`${baseUrl}/api/connect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connectionString }),
    });

    if (connectResponse.ok) {
      const connectData = await connectResponse.json();
      console.log("Connection successful:", connectData.message);
      console.log("Current cookies:", cookies);
    } else {
      const errorData = await connectResponse.json();
      console.log("Connection failed:", errorData.error);
    }
    console.log();

    // Test 3: Check session status after connection
    console.log("3. Testing session status after connection...");
    const sessionResponse2 = await fetchWithCookies(`${baseUrl}/api/session`);
    const sessionData2 = await sessionResponse2.json();
    console.log("Session status:", sessionData2);
    console.log("Expected: valid: true\n");

    // Test 4: Test API call with session
    console.log("4. Testing API call with session...");
    const tablesResponse = await fetchWithCookies(`${baseUrl}/api/tables`);
    if (tablesResponse.ok) {
      const tablesData = await tablesResponse.json();
      console.log(
        "Tables API successful, found",
        tablesData.tables?.length || 0,
        "tables"
      );
    } else {
      const errorData = await tablesResponse.json();
      console.log("Tables API failed:", errorData.error);
    }
    console.log();

    // Test 5: Test session debug endpoint
    console.log("5. Testing session debug endpoint...");
    const debugResponse = await fetchWithCookies(`${baseUrl}/api/session`, {
      method: "POST",
    });
    if (debugResponse.ok) {
      const debugData = await debugResponse.json();
      console.log("Debug info:", {
        currentSessionId: debugData.currentSessionId,
        isValid: debugData.isValid,
        cookieExists: debugData.cookieExists,
        totalSessions: debugData.sessionInfo?.totalSessions,
      });
    }
    console.log();

    // Test 6: Test AI API with session
    console.log("6. Testing AI API with session...");
    const aiResponse = await fetchWithCookies(`${baseUrl}/api/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "How many tables are in the database?",
        provider: "openai",
      }),
    });

    if (aiResponse.ok) {
      const aiData = await aiResponse.json();
      console.log(
        "AI API successful, got response:",
        aiData.aiResponse?.explanation?.substring(0, 100) + "..."
      );
    } else {
      const errorData = await aiResponse.json();
      console.log("AI API failed:", errorData.error);
    }
    console.log();
  } catch (error) {
    console.error("Test failed:", error.message);
  }
}

// Run the test
testSession();
