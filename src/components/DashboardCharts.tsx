import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function ReadinessTrendChart({
  data,
}: {
  data: Array<{ date: string; score: number }>;
}) {
  return (
    <figure className="space-y-2">
      <div className="h-36 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="readinessFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0F172A',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                borderRadius: '8px',
                color: '#F1F5F9',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="score"
              stroke="#3B82F6"
              strokeWidth={2}
              fill="url(#readinessFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-[11px] text-slate-400">
        Readiness progression: {data.map((d) => `${d.date} (${d.score}/100)`).join(' -> ')}
      </figcaption>
    </figure>
  );
}

export function SkillProficiencyChart({
  data,
}: {
  data: Array<{ name: string; proficiency: number }>;
}) {
  return (
    <figure className="space-y-2">
      <div className="h-52 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
            <Tooltip
              cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }}
              contentStyle={{
                backgroundColor: '#0F172A',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: '#F1F5F9',
                fontSize: '12px',
              }}
            />
            <Bar dataKey="proficiency" fill="#3B82F6" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-[11px] text-slate-400">
        Tracked skill summary: {data.map((s) => `${s.name} ${s.proficiency}%`).join(' · ')}
      </figcaption>
    </figure>
  );
}
