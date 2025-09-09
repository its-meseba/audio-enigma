import tkinter as tk
from tkinter import ttk
import sounddevice as sd
import numpy as np
import aubio
import json
import os
import matplotlib.pyplot as plt
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg

CONFIG_FILE = "jitter_config.json"
default_config = {
    "f0_min": 80,
    "f0_max": 400,
    "update_interval": 100,
    "plot_duration": 5,
    "rms_threshold_db": -60,
    "jitter_ymax": 3,
    "jitter_window_size": 20,
    "font_main": "Arial",
    "font_size_label": 12,
    "font_size_button": 14,
    "font_size_title": 24,
    "window_width": 1600,
    "window_height": 900
}

def load_config():
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE, "r") as f:
            return json.load(f)
    return default_config.copy()

def save_config(cfg):
    with open(CONFIG_FILE, "w") as f:
        json.dump(cfg, f, indent=2)

def jitter_ui(config):
    f0_min = config["f0_min"]
    f0_max = config["f0_max"]
    update_interval = config["update_interval"]
    plot_duration = config["plot_duration"]
    rms_threshold_db = config["rms_threshold_db"]
    jitter_ymax = config["jitter_ymax"]
    jitter_window_size = config["jitter_window_size"]

    f0_values, time_values, jitter_values = [], [], []
    stream = None
    pitch_o = aubio.pitch("default", 256, 128, 11025)
    pitch_o.set_unit("Hz")
    pitch_o.set_silence(-40)

    def compute_relative_jitter(f0_list):
        periods = [1.0 / f for f in f0_list if f > 0]
        if len(periods) < 3:
            return 0.0
        diffs = [abs(periods[i] - periods[i+1]) for i in range(len(periods)-1)]
        avg_diff = sum(diffs) / len(diffs)
        avg_period = sum(periods) / len(periods)
        return (avg_diff / avg_period) * 100

    def audio_callback(indata, frames, time, status):
        samples = np.mean(indata, axis=1).astype(np.float32)
        rms = np.sqrt(np.mean(samples ** 2))
        rms_db = 20 * np.log10(rms + 1e-12)
        pitch = pitch_o(samples)[0] if rms_db > rms_threshold_db else 0.0
        pitch = pitch if f0_min < pitch < f0_max else 0.0
        f0_values.append(pitch)
        time_values.append(len(f0_values) * 128 / 11025)
        jitter_values.append(compute_relative_jitter(f0_values[-jitter_window_size:]))

    def update_plot():
        if jitter_values:
            ax.clear()
            t = time_values[-len(jitter_values):]
            j = jitter_values[-len(t):]
            ax.plot(t, j, color="orange")
            ax.set_ylim(0, jitter_ymax)
            xmax = t[-1]
            xmin = max(0, xmax - plot_duration)
            ax.set_xlim(xmin, xmax)
            canvas.draw()
            jitter_label.config(text=f"Jitter: {j[-1]:.2f} %")
        win.after(update_interval, update_plot)

    def apply_settings():
        nonlocal f0_min, f0_max, update_interval, plot_duration, rms_threshold_db, jitter_ymax, jitter_window_size
        f0_min = int(entry_min.get())
        f0_max = int(entry_max.get())
        update_interval = int(entry_update.get())
        plot_duration = float(entry_duration.get())
        rms_threshold_db = float(entry_thresh.get())
        jitter_ymax = float(entry_ymax.get())
        jitter_window_size = int(entry_win.get())
        config.update({
            "f0_min": f0_min,
            "f0_max": f0_max,
            "update_interval": update_interval,
            "plot_duration": plot_duration,
            "rms_threshold_db": rms_threshold_db,
            "jitter_ymax": jitter_ymax,
            "jitter_window_size": jitter_window_size
        })
        save_config(config)

    def start():
        nonlocal stream
        if stream is None:
            stream = sd.InputStream(callback=audio_callback, channels=1, samplerate=11025, blocksize=128)
            stream.start()

    def stop():
        nonlocal stream
        if stream:
            stream.stop()
            stream.close()
            stream = None

    def close():
        stop()
        win.destroy()

    win = tk.Tk()
    win.geometry(f"{config['window_width']}x{config['window_height']}")
    win.title("rt_jitter")

    style = ttk.Style()
    style.configure("TButton", font=(config['font_main'], config['font_size_button']))

    jitter_label = tk.Label(win, text="Jitter: 0.00 %", font=(config['font_main'], config['font_size_title']))
    jitter_label.pack()
    fig, ax = plt.subplots(figsize=(12, 5))
    canvas = FigureCanvasTkAgg(fig, master=win)
    canvas.get_tk_widget().pack()

    frm = tk.Frame(win)
    frm.pack(pady=10)

    entry_min, entry_max, entry_update, entry_duration = ttk.Entry(frm), ttk.Entry(frm), ttk.Entry(frm), ttk.Entry(frm)
    entry_thresh, entry_ymax, entry_win = ttk.Entry(frm), ttk.Entry(frm), ttk.Entry(frm)
    for e, v in zip([entry_min, entry_max, entry_update, entry_duration, entry_thresh, entry_ymax, entry_win],
                    [f0_min, f0_max, update_interval, plot_duration, rms_threshold_db, jitter_ymax, jitter_window_size]):
        e.insert(0, str(v))

    labels = ["F0 Min", "F0 Max", "Update ms", "Süre (s)", "dB Eşiği", "Jitter Y Max", "Pencere"]
    for i, (lbl, ent) in enumerate(zip(labels, [entry_min, entry_max, entry_update, entry_duration, entry_thresh, entry_ymax, entry_win])):
        tk.Label(frm, text=lbl, font=(config['font_main'], config['font_size_label'])).grid(row=i, column=0)
        ent.grid(row=i, column=1)

    ttk.Button(frm, text="Ayarları Uygula", command=apply_settings).grid(row=7, column=0, columnspan=2, pady=10)

    button_frame = tk.Frame(win)
    button_frame.pack(pady=20)
    ttk.Button(button_frame, text="Başla", command=start).pack(side=tk.LEFT, padx=10)
    ttk.Button(button_frame, text="Dur", command=stop).pack(side=tk.LEFT, padx=10)
    ttk.Button(button_frame, text="Kapat", command=close).pack(side=tk.LEFT, padx=10)

    update_plot()
    win.mainloop()

if __name__ == "__main__":
    config = load_config()
    jitter_ui(config)
