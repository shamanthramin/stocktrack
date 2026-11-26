"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Stock = {
  id: number;
  name: string;
  buyPrice: number;
  quantity: number;
  currentPrice: number;
};

type DatabaseStock = {
  id: number;
  stock_name: string;
  buy_price: number | string;
  current_price: number | string;
  quantity: number;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

function fromDatabase(stock: DatabaseStock): Stock {
  return {
    id: stock.id,
    name: stock.stock_name,
    buyPrice: Number(stock.buy_price),
    quantity: Number(stock.quantity),
    currentPrice: Number(stock.current_price),
  };
}

async function getError(response: Response) {
  try {
    const result = await response.json();
    return result.error || "Something went wrong.";
  } catch {
    return "Something went wrong. Please try again.";
  }
}

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const [stocks, setStocks] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [currentPrice, setCurrentPrice] = useState("");

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session ?? null);
        setAuthLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession ?? null);
        setAuthLoading(false);
        if (!nextSession) {
          setStocks([]);
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token ?? session?.access_token ?? null;
    if (!token) {
      alert("Your session expired. Please sign in again.");
      return null;
    }
    return token;
  }, [session]);

  const loadStocks = useCallback(async (accessToken: string) => {
    setLoading(true);
    try {
      const response = await fetch("/api/stocks", {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(await getError(response));
      }

      const data: DatabaseStock[] = await response.json();
      setStocks(data.map(fromDatabase));
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Could not load stocks from Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!session?.access_token) {
      setStocks([]);
      setLoading(false);
      return;
    }

    void loadStocks(session.access_token);
  }, [session?.access_token, loadStocks]);

  async function handleAuthSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setAuthMessage("Enter a valid email and a password of at least 6 characters.");
      return;
    }

    setAuthSubmitting(true);
    try {
      if (authMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
        if (!data.session) {
          setAuthMessage(
            "Account created. Check your email for a confirmation link if email verification is enabled."
          );
        }
      }
      setPassword("");
    } catch (error) {
      setAuthMessage(
        error instanceof Error ? error.message : "Authentication failed."
      );
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setStocks([]);
  }

  const investment = stocks.reduce(
    (sum, stock) => sum + stock.buyPrice * stock.quantity,
    0
  );

  const currentValue = stocks.reduce(
    (sum, stock) => sum + stock.currentPrice * stock.quantity,
    0
  );

  const profitLoss = currentValue - investment;
  const returns = investment ? (profitLoss / investment) * 100 : 0;

  async function addStock(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const buy = Number(buyPrice);
    const qty = Number(quantity);
    const current = Number(currentPrice);

    if (
      !name.trim() ||
      !Number.isFinite(buy) ||
      !Number.isInteger(qty) ||
      !Number.isFinite(current) ||
      buy <= 0 ||
      qty <= 0 ||
      current < 0
    ) {
      alert(
        "Enter a stock name, positive buy price and whole-number quantity, and a valid current price."
      );
      return;
    }

    const token = await getAccessToken();
    if (!token) return;

    setSaving(true);

    try {
      const response = await fetch("/api/stocks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          stock_name: name.trim(),
          buy_price: buy,
          quantity: qty,
          current_price: current,
        }),
      });

      if (!response.ok) {
        throw new Error(await getError(response));
      }

      const data: DatabaseStock = await response.json();

      setStocks((previous) => [...previous, fromDatabase(data)]);
      setName("");
      setBuyPrice("");
      setQuantity("");
      setCurrentPrice("");
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Could not save the stock."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStockPrice(id: number, newPrice: number) {
    if (!Number.isFinite(newPrice) || newPrice < 0) {
      alert("Enter a valid current price.");
      return;
    }

    const token = await getAccessToken();
    if (!token) return;

    try {
      const response = await fetch("/api/stocks", {
        method: "PATCH",
        headers: {
          "Content-