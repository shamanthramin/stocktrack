
"use client";

import { useEffect, useState } from "react";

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
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [currentPrice, setCurrentPrice] = useState("");

  // Load stocks from Supabase when the page opens
  useEffect(() => {
    let active = true;

    async function loadStocks() {
      try {
        const response = await fetch("/api/stocks", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(await getError(response));
        }

        const data: DatabaseStock[] = await response.json();

        if (active) {
          setStocks(data.map(fromDatabase));
        }
      } catch (error) {
        if (active) {
          alert(
            error instanceof Error
              ? error.message
              : "Could not load stocks from Supabase."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStocks();

    return () => {
      active = false;
    };
  }, []);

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

  // Add a stock to Supabase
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

    setSaving(true);

    try {
      const response = await fetch("/api/stocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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

  // Update the current price in Supabase
  async function updateStockPrice(id: number, newPrice: number) {
    if (!Number.isFinite(newPrice) || newPrice < 0) {
      alert("Enter a valid current price.");
      return;
    }

    try {
      const response = await fetch("/api/stocks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          current_price: newPrice,
        }),
      });

      if (!response.ok) {
        throw new Error(await getError(response));
      }

      const data: DatabaseStock = await response.json();

      setStocks((previous) =>
        previous.map((stock) =>
          stock.id === id ? fromDatabase(data) : stock
        )
      );
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Could not update the stock price."
      );
    }
  }

  function editStockPrice(stock: Stock) {
    const answer = prompt(
      `Enter the new current price for ${stock.name}:`,
      String(stock.currentPrice)
    );

    if (answer === null || answer.trim() === "") return;

    const newPrice = Number(answer);

    if (!Number.isFinite(newPrice) || newPrice < 0) {
      alert("Enter a valid current price.");
      return;
    }

    void updateStockPrice(stock.id, newPrice);
  }

  // Delete a stock from Supabase
  async function deleteStock(id: number) {
    if (!confirm("Are you sure you want to delete this stock?")) {
      return;
    }

    try {
      const response = await fetch("/api/stocks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (!response.ok) {
        throw new Error(await getError(response));
      }

      setStocks((previous) =>
        previous.filter((stock) => stock.id !== id)
      );
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Could not delete the stock."
      );
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              StockTrack
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Your personal stock portfolio dashboard
            </p>
          </div>
          <span className="rounded-full bg-white px-4 py-2 text-sm text-slate-600 shadow-sm">
            Manual price tracking
          </span>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total Investment", value: investment, color: "" },
            { label: "Current Value", value: currentValue, color: "" },
            {
              label: "Profit / Loss",
              value: profitLoss,
              color:
                profitLoss >= 0
                  ? "text-emerald-600"
                  : "text-red-600",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <p className="text-sm text-slate-500">{item.label}</p>
              <p
                className={`mt-3 text-2xl font-semibold ${item.color}`}
              >
                {money(item.value)}
              </p>
            </div>
          ))}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Overall Return</p>
            <p
              className={`mt-3 text-2xl font-semibold ${
                returns >= 0
                  ? "text-emerald-600"
                  : "text-red-600"
              }`}
            >
              {returns.toFixed(2)}%
            </p>
          </div>
        </section>

        <section className="mt-8 grid gap-8 lg:grid-cols-[360px_1fr]">
          <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Add a stock</h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter your purchase and current prices.
            </p>

            <form onSubmit={addStock} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Stock name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. PNB"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Buy price (₹)
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="any"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  placeholder="120"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Quantity
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="5"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Current price (₹)
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  step="any"
                  value={currentPrice}
                  onChange={(e) => setCurrentPrice(e.target.value)}
                  placeholder="125"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-700"
                />
              </div>

              <button
                type="submit"
                disabled={saving || loading}
                className="w-full rounded-lg bg-slate-900 px-4 py-3 font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving..." : "+ Add stock"}
              </button>
            </form>
          </div>

          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Your holdings</h2>
            <p className="mt-1 text-sm text-slate-500">
              {stocks.length} stock{" "}
              {stocks.length === 1 ? "entry" : "entries"}
            </p>

            {loading ? (
              <p className="mt-6 py-8 text-center text-slate-500">
                Loading your saved stocks...
              </p>
            ) : stocks.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-300 px-4 py-12 text-center">
                <p className="font-medium">No holdings yet</p>
                <p className="mt-2 text-sm text-slate-500">
                  Add your first stock using the form.
                </p>
              </div>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-3 pr-4">Stock</th>
                      <th className="pb-3 pr-4">Qty</th>
                      <th className="pb-3 pr-4">Invested</th>
                      <th className="pb-3 pr-4">Current value</th>
                      <th className="pb-3 pr-4">P/L</th>
                      <th className="pb-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stocks.map((stock) => {
                      const invested =
                        stock.buyPrice * stock.quantity;
                      const value =
                        stock.currentPrice * stock.quantity;
                      const pl = value - invested;

                      return (
                        <tr
                          key={stock.id}
                          className="border-b border-slate-100"
                        >
                          <td className="py-4 pr-4 font-semibold">
                            {stock.name}
                          </td>
                          <td className="py-4 pr-4">
                            {stock.quantity}
                          </td>
                          <td className="py-4 pr-4">
                            {money(invested)}
                          </td>
                          <td className="py-4 pr-4">
                            {money(value)}
                          </td>
                          <td
                            className={`py-4 pr-4 font-medium ${
                              pl >= 0
                                ? "text-emerald-600"
                                : "text-red-600"
                            }`}
                          >
                            {money(pl)}
                          </td>
                          <td className="py-4">
                            <div className="flex gap-3">
                              <button
                                onClick={() => editStockPrice(stock)}
                                className="text-blue-600 hover:underline"
                              >
                                Edit price
                              </button>
                              <button
                                onClick={() => void deleteStock(stock.id)}
                                className="text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <p className="mt-8 text-center text-xs text-slate-500">
          StockTrack is a tracking tool. Prices are entered manually
          and may not reflect live market prices.
        </p>
      </div>
    </main>
  );
}
