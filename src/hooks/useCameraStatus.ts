import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { CameraStatus, SavedCameraConfig } from '../types';

export function useCameraStatus(enabled: boolean) {
  const [cameraStatus, setCameraStatus] = useState<CameraStatus | null>(null);
  const [savedConfig, setSavedConfig] = useState<SavedCameraConfig | null>(null);
  const [allowTestVideo, setAllowTestVideo] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const data = await api.getCameraStatus();
      setCameraStatus(data.camera);
      setSavedConfig(data.saved_config);
      setAllowTestVideo(data.allow_test_video);
    } catch {
      // Handled globally on 401
    }
  }, [enabled]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { cameraStatus, savedConfig, allowTestVideo, refresh, setCameraStatus };
}
