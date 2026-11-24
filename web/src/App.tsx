import { ActivityList } from "./components/ActivityList";
import { activities } from "./data/activities";

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <h1 className="text-2xl font-bold">Reservas Excursiones Islandia</h1>
          <p className="mt-1 text-sm text-slate-400">
            Portfolio project with demo data only. Please do not enter real personal data.
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <ActivityList activities={activities} />
      </main>
    </div>
  );
}
