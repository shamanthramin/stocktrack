
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

// GET: Load all stocks
export async function GET() {
  const { data, error } = await supabase
    .from("stocks")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(data);
}

// POST: Add a stock
export async function POST(request: Request) {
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

    const { data, error } = await supabase
      .from("stocks")
      .insert([{
        stock_name,
        buy_price,
        current_price,
        quantity,
      }])
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }
}

// PATCH: Update a stock's current price
export async function PATCH(request: Request) {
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

    const { data, error } = await supabase
      .from("stocks")
      .update({ current_price })
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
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

// DELETE: Remove a stock
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const id = Number(body.id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid stock ID." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("stocks")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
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
