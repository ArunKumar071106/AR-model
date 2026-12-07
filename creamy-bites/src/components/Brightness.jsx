export default function Brightness({ value, onChange }) {
  return (
    <div className="camera-level interactive" data-pointer-coalesce="">
      <label>
        Camera brightness
        <output>{value.toFixed(2)}×</output>
        <input
          type="range"
          min="1"
          max="8"
          step="0.25"
          aria-label="Camera brightness"
          aria-valuetext={value.toFixed(2) + "×"}
          value={value}
          onInput={(e) => onChange(e.currentTarget.valueAsNumber)}
        />
      </label>
    </div>
  );
}
