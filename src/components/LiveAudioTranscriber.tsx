/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Radio, Play, Square, Circle, Sparkles, Volume2, Guitar } from 'lucide-react';
import {
  LivePitchFrame,
  liveAudioEngine,
} from '../musicology/livePitchDetector';
import { NotationNote } from '../musicology/swaraCalculator';

interface LiveAudioTranscriberProps {
  rootKey: string;
  onNoteDetectedAndRecorded: (note: NotationNote) => void;
}

export const LiveAudioTranscriber: React.FC<LiveAudioTranscriberProps> = ({
  rootKey,
  onNoteDetectedAndRecorded,
}) => {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [currentFrame, setCurrentFrame] = useState<LivePitchFrame | null>(null);
  const [recordedCount, setRecordedCount] = useState<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    liveAudioEngine.setRootKey(rootKey);
  }, [rootKey]);

  useEffect(() => {
    const unsubPitch = liveAudioEngine.subscribePitch((frame) => {
      setCurrentFrame(frame);
    });

    const unsubRecord = liveAudioEngine.subscribeNoteRecorded((note) => {
      onNoteDetectedAndRecorded(note);
      setRecordedCount((prev) => prev + 1);
    });

    return () => {
      unsubPitch();
      unsubRecord();
      liveAudioEngine.stop();
    };
  }, [onNoteDetectedAndRecorded]);

  // Live oscilloscope waveform loop
  useEffect(() => {
    let animId: number;

    const drawWaveform = () => {
      const canvas = canvasRef.current;
      const analyser = liveAudioEngine.getAnalyser();

      if (canvas && analyser) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const width = canvas.width;
          const height = canvas.height;
          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);
          analyser.getByteTimeDomainData(dataArray);

          ctx.fillStyle = '#0c0a09';
          ctx.fillRect(0, 0, width, height);

          ctx.lineWidth = 2;
          ctx.strokeStyle = '#f59e0b';
          ctx.beginPath();

          const sliceWidth = (width * 1.0) / bufferLength;
          let x = 0;

          for (let i = 0; i < bufferLength; i++) {
            const v = dataArray[i] / 128.0;
            const y = (v * height) / 2;

            if (i === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }

            x += sliceWidth;
          }

          ctx.lineTo(width, height / 2);
          ctx.stroke();
        }
      }

      animId = requestAnimationFrame(drawWaveform);
    };

    if (isListening && !isSimulating) {
      drawWaveform();
    }

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [isListening, isSimulating]);

  const handleStartMic = async () => {
    const success = await liveAudioEngine.startMicrophone();
    if (success) {
      setIsListening(true);
      setIsSimulating(false);
    } else {
      // If mic fails due to permissions in iframe, launch simulator
      liveAudioEngine.startSimulator();
      setIsListening(true);
      setIsSimulating(true);
    }
  };

  const handleStartSimulator = () => {
    liveAudioEngine.startSimulator();
    setIsListening(true);
    setIsSimulating(true);
  };

  const handleStop = () => {
    liveAudioEngine.stop();
    setIsListening(false);
    setIsRecording(false);
    setIsSimulating(false);
    setCurrentFrame(null);
  };

  const handleToggleRecording = () => {
    const next = !isRecording;
    setIsRecording(next);
    liveAudioEngine.setIsRecording(next);
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl w-full min-w-0 max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4 border-b border-stone-800 pb-3 min-w-0">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                Live Real-Time Audio Feed Transcriber
              </h3>
              <span className={`text-[10px] font-mono ${
                isListening
                  ? isSimulating
                    ? 'text-cyan-400'
                    : 'text-emerald-400 animate-pulse'
                  : 'text-stone-500'
              }`}>
                · {isListening ? (isSimulating ? 'Virtual Feed Active' : 'Live Mic Active') : 'Idle'}
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">
              Sing, hum, or play guitar into microphone to transcribe swaras, Bengali notations, and guitar frets live.
            </p>
          </div>
        </div>

        {/* Live Controls */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {!isListening ? (
            <>
              <button
                onClick={handleStartMic}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs shadow-sm transition-colors"
              >
                <Mic className="w-3.5 h-3.5" />
                Start Live Mic Feed
              </button>
              <button
                onClick={handleStartSimulator}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-mono transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Simulate Feed
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleToggleRecording}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg font-bold text-xs transition-colors ${
                  isRecording
                    ? 'bg-rose-500 hover:bg-rose-400 text-white animate-pulse'
                    : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
                }`}
              >
                <Circle className={`w-3 h-3 ${isRecording ? 'fill-white' : 'fill-rose-500 text-rose-500'}`} />
                {isRecording ? `Recording Notes (${recordedCount})` : 'Start Recording Notes'}
              </button>
              <button
                onClick={handleStop}
                className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Pitch Detection Meter */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-stone-950 border border-stone-800 rounded-lg p-4">
        {/* Pitch Display Card */}
        <div className="flex flex-col items-center justify-center p-3 bg-stone-900/60 border border-stone-800 rounded-lg text-center">
          <span className="text-[10px] text-stone-500 uppercase tracking-wider font-mono">
            Detected Swara & Pitch
          </span>

          <div className="text-4xl font-black text-amber-400 font-serif my-1">
            {currentFrame && currentFrame.isConfident ? currentFrame.bengaliSymbol : '--'}
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
            <span className="text-stone-300">
              {currentFrame && currentFrame.isConfident ? currentFrame.swara : 'Silence'}
            </span>
            <span className="text-stone-500">·</span>
            <span className="text-cyan-400">
              {currentFrame && currentFrame.isConfident ? currentFrame.bengaliSwara : '--'}
            </span>
            <span className="text-stone-500">·</span>
            <span className="text-amber-400">
              Pitch {currentFrame && currentFrame.isConfident ? (currentFrame.pitch >= 0 ? `+${currentFrame.pitch}` : currentFrame.pitch) : '0'}
            </span>
          </div>

          <div className="text-[11px] text-stone-400 mt-1 font-mono">
            Western Note: <span className="text-emerald-400 font-bold">{currentFrame?.noteName || '--'}</span>
          </div>
        </div>

        {/* Live Audio Oscilloscope & Frequency */}
        <div className="flex flex-col justify-between p-3 bg-stone-900/60 border border-stone-800 rounded-lg">
          <div className="flex items-center justify-between text-[10px] font-mono text-stone-400 mb-1">
            <span>Audio Waveform</span>
            <span className="text-amber-400 font-bold">
              {currentFrame?.frequency ? `${currentFrame.frequency.toFixed(1)} Hz` : '-- Hz'}
            </span>
          </div>

          <div className="h-16 bg-stone-950 rounded border border-stone-800 overflow-hidden relative">
            <canvas
              ref={canvasRef}
              width={300}
              height={64}
              className="w-full h-full block"
            />
          </div>

          {/* Volume Indicator */}
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[10px] text-stone-500 font-mono">Input:</span>
            <div className="flex-1 h-1.5 bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-75"
                style={{ width: `${(currentFrame?.volume || 0) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Guitar Fret & Tuning Cents Needle */}
        <div className="flex flex-col justify-between p-3 bg-stone-900/60 border border-stone-800 rounded-lg">
          <div>
            <span className="text-[10px] text-stone-500 uppercase tracking-wider font-mono">
              Guitar Fret Position
            </span>
            <div className="mt-1 flex items-center gap-2">
              <Guitar className="w-5 h-5 text-amber-400" />
              <div className="text-sm font-bold text-stone-200 font-mono">
                {currentFrame && currentFrame.stringNumber !== undefined
                  ? `String ${currentFrame.stringNumber}, Fret ${currentFrame.fret}`
                  : 'Play note on guitar'}
              </div>
            </div>
          </div>

          {/* Tuning needle */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[10px] font-mono text-stone-400 mb-1">
              <span>Flat (-50¢)</span>
              <span className={Math.abs(currentFrame?.cents || 0) < 5 ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                {currentFrame ? `${currentFrame.cents > 0 ? `+${currentFrame.cents}` : currentFrame.cents} cents` : '0¢'}
              </span>
              <span>Sharp (+50¢)</span>
            </div>
            <div className="w-full h-2 bg-stone-800 rounded-full relative overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-emerald-500 z-10" />
              <div
                className="absolute top-0 bottom-0 w-2 bg-amber-400 rounded-full transform -translate-x-1/2 transition-all duration-75"
                style={{
                  left: `${50 + (currentFrame?.cents || 0)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
