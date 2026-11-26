import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

async function getAuthenticatedClient(request: Request) {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (!token) {
    return { error: "Missing authorization token.", status: 401 as const };
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    return { error: "Unauthorized.", status: 401 as const };
  }

  return { supabase, user };
}

// GET: Load logged-in user's stocks
export async function GET(request: Request) {
  const auth = await getAuthenticatedClient(request);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await auth.supabase
    .from("stocks")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST: Add a stock for the logged-in user
export async function POST(request: Request) {
  const auth = await getAuthenticatedClient(request);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  try {
    const body = await request.json();

    const stock_name = String(body.stock_name ?? "").trim();
    const buy_price = Number(body.buy_price);
    const current_price = Number(body.current_price);
    const quantity = Number(body.quantity);

    if (
      !stock_name ||
      !Number.isFinite(buy_price) ||
      buy_price <= 0 ||
      !Number.isFinite(current_price) ||
      current_price < 0 ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid stock details." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("stocks")
      .insert([
        {
          stock_name,
          buy_price,
          current_price,
          quantity,
          user_id: auth.user.id,
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }
}

// PATCH: Update a stock's current price for the logged-in user
export async function PATCH(request: Request) {
  const auth = await getAuthenticatedClient(request);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const current_price = Number(body.current_price);

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !Number.isFinite(current_price) ||
      current_price < 0
    ) {
      return NextResponse.json(
        { error: "Invalid stock ID or current price." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("stocks")
      .update({ current_price })
      .eq("id", id)
      .eq("user_id", auth.user.id)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json(
        { error: "Stock not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }
}

// DELETE: Remove a stock for the logged-in user
export async function DELETE(request: Request) {
  const auth = await getAuthenticatedClient(request);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid stock ID." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("stocks")
      .delete()
      .eq("id", id)
      .eq("user_id", auth.user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json(
        { error: "Stock not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }
}