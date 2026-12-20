export type CameraConnectionState = 'OFFLINE' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'ERROR';

export interface CameraStatus {
  status: CameraConnectionState;
  camera_name: string;
  protocol: string;
  camera_ip: string;
  masked_url: string;
  resolution: string;
  width: number;
  height: number;
  capture_fps: number;
  error_code: string;
  error_message: string;
  reconnect_attempt: number;
  is_test_input: boolean;
  connected_at: string | null;
}

export interface SavedCameraConfig {
  name: string;
  protocol: string;
  ip: string;
  port: number | null;
  stream_path: string;
  masked_url: string;
  has_credentials: boolean;
}

export interface AIEngineStatus {
  status: 'INITIALIZING' | 'ACTIVE' | 'ERROR';
  model_name: string;
  device: string;
  hardware: string;
  fp16: boolean;
  last_inference_ms: number;
  error_message: string;
}

export interface Detection {
  track_id: number;
  class_name: string;
  role_label: string;
  label: string;
  is_person: boolean;
  is_unauthorized: boolean;
  confidence: number;
  confidence_pct: number;
  bbox: [number, number, number, number]; // [x1, y1, x2, y2] normalized 0..1
  face_bbox?: [number, number, number, number] | null;
  center: [number, number];
  ground_point: [number, number];
  zones: string[];
  zone_status: string;
  distance_m: number | null;
  distance_approx: boolean;
  timestamp: string;
}

export interface TrackerSummary {
  active_people_count: number;
  active_animal_count: number;
  active_track_ids: number[];
  total_unique_people_session: number;
  unauthorized_entries_session: number;
}

export interface EventStats {
  total_events: number;
  unauthorized_entries: number;
  zone_breaches: number;
  human_events: number;
  animal_events: number;
}

export interface NightVisionConfig {
  enabled: boolean;
  gamma: number;
  clahe_clip: number;
  denoise_strength: number;
  brightness: number;
  contrast: number;
  scanlines: boolean;
  vignette: boolean;
}

export interface AppSettings {
  system: {
    armed_mode: boolean;
    alert_cooldown_seconds: number;
    track_expiry_seconds: number;
    save_all_human_events: boolean;
    save_animal_events: boolean;
    save_event_clips: boolean;
  };
  nvr?: {
    enabled: boolean;
    retention_minutes: number;
    segment_minutes: number;
    event_clip_seconds: number;
  };
  ai: {
    model_name: string;
    confidence_threshold: number;
    iou_threshold: number;
    imgsz: number;
    run_on_enhanced: boolean;
    jpeg_quality: number;
  };
  night_vision: NightVisionConfig;
  calibration: {
    calibrated: boolean;
    mode: 'reference_height' | 'camera_geometry' | 'homography';
    ref_distance_m: number;
    ref_pixel_height: number;
    camera_height_m: number;
    camera_tilt_deg: number;
    vertical_fov_deg: number;
    assumed_person_height_m: number;
    homography_image_points: number[][];
    homography_world_points: number[][];
  };
  notifications: {
    siren_http: {
      enabled: boolean;
      url: string;
      method: string;
      payload_json: string;
      has_auth_header?: boolean;
    };
    siren_gpio: {
      enabled: boolean;
      pin: number;
      duration_seconds: number;
    };
    twilio_sms: {
      enabled: boolean;
      account_sid: string;
      from_number: string;
      to_number: string;
      has_auth_token?: boolean;
    };
    telegram: {
      enabled: boolean;
      chat_id: string;
      has_bot_token?: boolean;
    };
    webhook: {
      enabled: boolean;
      url: string;
      has_secret?: boolean;
    };
  };
}

export interface SecurityZone {
  id: string;
  name: string;
  zone_type: 'polygon' | 'tripwire';
  points: [number, number][];
  direction: 'both' | 'in' | 'out';
  enabled: boolean;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface SecurityEvent {
  id: string;
  event_type: string;
  camera_name: string;
  camera_ip: string;
  zone_name: string;
  track_id: number;
  object_class: string;
  confidence: number;
  status: string;
  alert_message: string;
  snapshot_annotated: string;
  snapshot_crop: string;
  clip_file: string;
  created_at: string;
}

export interface NVRRecordingItem {
  filename: string;
  size_mb: number;
  modified_at: string;
  is_recording: boolean;
}

export interface TelemetryMessage {
  type: 'telemetry';
  system_online: boolean;
  camera: CameraStatus;
  ai: AIEngineStatus;
  inference_fps: number;
  detections: Detection[];
  tracker: TrackerSummary;
  stats: EventStats;
  armed_mode: boolean;
  night_vision: NightVisionConfig;
}
