import { botanicalCategories } from "@/lib/botanical-categories";
export function BotanicalSymbol({
  category,
  fruit = false,
}: {
  category: string;
  fruit?: boolean;
}) {
  const spec = botanicalCategories[category] || botanicalCategories.community,
    c = spec.color;
  if (fruit) {
    switch (category) {
      case "technology":
        return (
          <g fill={c} stroke="#244b86" strokeWidth=".7">
            {[
              [-6, 3],
              [6, 3],
              [0, -6],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="7" />
                <path d={`M${x - 3} ${y - 2}l3-2 3 2-3 2Z`} fill="#a9c8ee" />
              </g>
            ))}
          </g>
        );
      case "performance":
        return (
          <g>
            <path
              d="M-7 3Q-3-13 4-14Q9-8 8 4"
              fill="none"
              stroke="#79845e"
              strokeWidth="1.5"
            />
            <circle cx="-7" cy="6" r="7" fill={c} />
            <circle cx="8" cy="8" r="7" fill="#dc5964" />
          </g>
        );
      case "community":
        return (
          <g>
            <path
              d="M0-12V-18M0-12Q12-22 16-13Q6-9 0-12"
              fill="#81966e"
              stroke="#6b805a"
            />
            {[
              [-7, -7],
              [6, -7],
              [-9, 3],
              [4, 3],
              [0, 12],
            ].map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="6"
                fill={i % 2 ? "#80629f" : c}
                stroke="#f8f4ec"
                strokeWidth=".6"
              />
            ))}
          </g>
        );
      case "crew":
        return (
          <g>
            <path d="M0-7L-11-19L-5-8L0-23L5-8L12-18L7-5" fill="#788950" />
            <ellipse cy="5" rx="10" ry="14" fill="#d9aa49" />
            <path
              d="M-8-4L8 13M-10 4L3 18M8-4L-8 13M10 4L-3 18"
              stroke="#ae7d2e"
              strokeWidth="1"
            />
          </g>
        );
      case "learning":
        return (
          <g>
            <path
              d="M1-9Q-11-7-9 5Q-15 17 0 18Q16 17 10 5Q8-5 1-9"
              fill={c}
              stroke="#458871"
            />
            <path
              d="M1-8L4-17M3-12Q14-18 15-9Q8-6 3-12"
              stroke="#6b805a"
              fill="#96ae6f"
            />
          </g>
        );
      case "research":
        return (
          <g>
            <path
              d="M0-14Q-3-3-10 5Q-15 18 1 18Q17 18 10 4Q4-3 0-14Z"
              fill={c}
            />
            <path d="M1-8Q-1 7 2 14" stroke="#c6a5ba" strokeWidth="2" />
          </g>
        );
      case "enterprise":
        return (
          <g>
            <path
              d="M4-12Q22-7 12 11Q3 25-9 13Q-20 2-8-9Q-2-12 4-12Z"
              fill="#e1b63d"
            />
            <path
              d="M0-12L4-19M3-14Q14-23 18-12Q10-8 3-14"
              stroke="#849257"
              fill="#8ba26c"
            />
          </g>
        );
      case "creative":
        return (
          <g>
            <path d="M0-17Q16-9 13 7Q10 21-4 17Q-19 10-12-6Z" fill={c} />
            {[-9, 0, 9].map((x, i) => (
              <path key={i} d={`M${x} -2l-6-8 1 13 7 6`} fill="#94a771" />
            ))}
            <path d="M0-9Q7 2 2 12" stroke="#f3bdcf" strokeWidth="2" />
          </g>
        );
      case "leadership":
        return (
          <g>
            <path d="M-5-12L-7-18L0-15L7-18L5-12" fill={c} />
            <circle cy="3" r="13" fill={c} />
            <path
              d="M-7-4Q-11 5-4 11"
              fill="none"
              stroke="#c06f85"
              strokeWidth="2"
            />
          </g>
        );
      case "service":
        return (
          <g>
            <path
              d="M0-8Q-16-15-14 2Q-12 21 0 14Q13 21 15 2Q17-14 0-8"
              fill={c}
            />
            <path
              d="M0-7L3-17M3-12Q13-20 16-11Q9-7 3-12"
              fill="#98ad7d"
              stroke="#607653"
            />
          </g>
        );
      case "culture":
        return (
          <g>
            <ellipse cy="3" rx="13" ry="15" fill="#9ab270" />
            <path d="M0-10Q-10-3-8 7Q0 18 8 7Q10-3 0-10" fill={c} />
            {[-4, 0, 4].map((x) => (
              <circle key={x} cx={x} cy="5" r="1" fill="#f8e5b6" />
            ))}
          </g>
        );
      default:
        return (
          <g>
            <circle cy="3" r="14" fill={c} />
            <path
              d="M0-11L2-18M2-12Q15-20 17-11Q9-7 2-12"
              stroke="#77834e"
              fill="#8f9c60"
            />
            <path
              d="M-7-5Q-12 0-9 7"
              stroke="#f5d491"
              fill="none"
              strokeWidth="2"
            />
          </g>
        );
    }
  }
  if (category === "learning")
    return (
      <g>
        <path
          d="M0 14V-12M0 12Q-16 6-15-2Q-5-2 0 9"
          stroke="#799067"
          fill="#91a17a"
          strokeWidth="2"
        />
        <path d="M-12-17L-5-10L0-20L6-10L13-18Q15 6 0 6Q-15 6-12-17" fill={c} />
      </g>
    );
  if (category === "enterprise")
    return (
      <g>
        <path
          d="M-12 15L10-7M-8 9L-18-5L2 1L-4-20L8-5L15-18L12 5Z"
          fill={c}
          stroke="#c77b3e"
          strokeWidth="1"
        />
        <path d="M2 5L22-8L10 12" fill="#667b96" />
      </g>
    );
  if (category === "leadership")
    return (
      <g>
        <path d="M0 17V-18" stroke="#879068" strokeWidth="2" />
        {[-13, -5, 3, 11].map((y, i) => (
          <ellipse
            key={i}
            cx={i % 2 ? 4 : -4}
            cy={y}
            rx="7"
            ry="5"
            fill={c}
            stroke="#bb708a"
            strokeWidth=".7"
          />
        ))}
      </g>
    );
  if (category === "community")
    return (
      <g>
        {[
          [-7, -7],
          [7, -7],
          [0, 7],
          [-9, 7],
          [10, 6],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            {[0, 90, 180, 270].map((a) => (
              <ellipse
                key={a}
                cy="-3"
                rx="3"
                ry="4"
                fill={c}
                transform={`rotate(${a})`}
              />
            ))}
            <circle r="1.5" fill="#f7e3a7" />
          </g>
        ))}
      </g>
    );
  const petals =
    category === "sports"
      ? 12
      : category === "creative"
        ? 16
        : category === "service"
          ? 10
          : category === "crew"
            ? 14
            : category === "culture"
              ? 3
              : category === "research"
                ? 6
                : 5;
  return (
    <g>
      {Array.from({ length: petals }, (_, i) => (
        <ellipse
          key={i}
          cy={category === "creative" ? -8 : -7}
          rx={petals > 9 ? 3 : 6}
          ry={petals > 9 ? 9 : 10}
          fill={category === "service" ? "#fffaf0" : c}
          stroke={category === "service" ? "#cbbd98" : c}
          strokeWidth=".6"
          opacity={i % 2 ? 0.87 : 1}
          transform={`rotate(${(i * 360) / petals})`}
        />
      ))}
      {category === "creative" &&
        Array.from({ length: 8 }, (_, i) => (
          <ellipse
            key={i}
            cy="-4"
            rx="2"
            ry="6"
            fill="#e598c1"
            transform={`rotate(${i * 45})`}
          />
        ))}
      <circle
        r={category === "sports" ? 6 : 3.5}
        fill={category === "sports" ? "#76532e" : "#e8bf68"}
      />
      {category === "performance" && (
        <path d="M0 0L12-14" stroke="#f2c773" strokeWidth="2" />
      )}
    </g>
  );
}
