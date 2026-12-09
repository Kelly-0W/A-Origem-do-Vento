export default function RosaDosVentos({ tamanho = 39 }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="20.5" stroke="currentColor" strokeWidth="0.8" opacity="0.45" />
      <path
        d="M24 2 27 17.5 38.1 9.9 30.5 21 46 24 30.5 27 38.1 38.1 27 30.5 24 46 21 30.5 9.9 38.1 17.5 27 2 24 17.5 21 9.9 9.9 21 17.5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="0.6"
      />
      <path
        d="M24 8 26 22 40 24 26 26 24 40 22 26 8 24 22 22Z"
        fill="#241815"
        opacity="0.72"
      />
      <circle cx="24" cy="24" r="2.2" fill="currentColor" />
    </svg>
  )
}
