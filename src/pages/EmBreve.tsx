export default function EmBreve({ titulo, etapa }: { titulo: string; etapa: string }) {
  return (
    <div className="flex flex-col items-center gap-2 pt-16 text-center">
      <h1 className="text-2xl font-bold">{titulo}</h1>
      <p className="text-neutral-500">Em breve: chega na {etapa}.</p>
    </div>
  )
}
