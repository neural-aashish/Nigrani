import crypto from 'node:crypto';
import { Project } from '../models/Project.js';
import { SiteDnaInspection } from '../models/SiteDnaInspection.js';
import { SiteDnaProfile } from '../models/SiteDnaProfile.js';
import { User } from '../models/User.js';
import { readSiteDnaAssetAsDataUrl } from '../services/sitedna.service.js';

function sha256OfDataUrl(dataUrl) {
  const b64 = String(dataUrl).split(',')[1] || '';
  return crypto.createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');
}

function phashStubFromDataUrl(dataUrl) {
  const b64 = String(dataUrl).split(',')[1] || '';
  return crypto.createHash('md5').update(Buffer.from(b64, 'base64').subarray(0, 4096)).digest('hex').slice(0, 16);
}

export async function seedSiteDna({ manageConnection = false } = {}) {
  let connectDB;
  let disconnectDB;
  if (manageConnection) {
    ({ connectDB, disconnectDB } = await import('../config/db.js'));
    await connectDB();
  }

  const [p1, p3, p4, official, auditor] = await Promise.all([
    Project.findOne({ projectId: 'NGR-RJ-2026-0001' }).lean(),
    Project.findOne({ projectId: 'NGR-RJ-2026-0003' }).lean(),
    Project.findOne({ projectId: 'NGR-RJ-2026-0004' }).lean(),
    User.findOne({ role: 'official' }).lean(),
    User.findOne({ role: 'auditor' }).lean(),
  ]);

  const seeds = [
    p3 && {
      project: p3,
      landmarks: [
        'Ramgarh East Panchayat compound boundary wall',
        'Overhead staging plinth & approach pipeline trench',
        'Horizon water distribution manifold marker',
      ],
      baselineFile: 'sat-tank-incomplete.jpg',
      orbCount: 186,
      inspections: [
        {
          id: 'INSP-RJ-0003-JAN',
          label: 'January Inspection',
          stage: 'Before',
          date: new Date('2026-01-18T10:15:00Z'),
          progress: 20,
          file: 'sat-tank-incomplete.jpg',
          drift: 4.2,
          sceneMatch: 94.0,
          goodMatches: 44,
          panDetected: true,
          liveMotion: 84.5,
          visualDelta: 0,
          reliability: 'High',
          decision: 'Verified',
          note: 'Initial foundation pit & ring footing established at registered tank coordinates.',
          challengePrompt: 'Capture 5-second live video panning left to right framing foundation footings & East boundary wall.',
        },
        {
          id: 'INSP-RJ-0003-FEB',
          label: 'February Inspection',
          stage: 'During',
          date: new Date('2026-02-21T11:05:00Z'),
          progress: 60,
          file: 'field-tank-staging.jpg',
          drift: 5.8,
          sceneMatch: 76.2,
          goodMatches: 26,
          panDetected: true,
          liveMotion: 81.0,
          visualDelta: 34.8,
          reliability: 'High',
          decision: 'Verified',
          note: 'Visible staging tower erection and RCC column casting match February progress report.',
          challengePrompt: 'Capture 5-second live video panning left to right across staging piers & Panchayat boundary corner.',
        },
        {
          id: 'INSP-RJ-0003-MAR',
          label: 'March Inspection',
          stage: 'During',
          date: new Date('2026-03-26T09:42:00Z'),
          progress: 90,
          file: 'field-tank-mar-claim.jpg',
          drift: 6.1,
          sceneMatch: 78.4,
          goodMatches: 28,
          panDetected: false,
          liveMotion: 24.0,
          visualDelta: 1.8,
          reliability: 'Needs Review',
          decision: 'Flagged',
          note: 'Reported progress jumped +30 pp to 90%, while structural imagery shows negligible change vs February.',
          challengePrompt: 'Capture 5-second live video panning left to right framing dome ring beam & completed bowl.',
        },
      ],
    },
    p1 && {
      project: p1,
      landmarks: [
        'Kheri School corner boundary masonry wall',
        'Electric pole alignment along Station Approach carriageway',
        'Shoulder drainage kerbstone corridor',
      ],
      baselineFile: 'sat-road-before.jpg',
      orbCount: 194,
      inspections: [
        {
          id: 'INSP-RJ-0001-JAN',
          label: 'January Baseline',
          stage: 'Before',
          date: new Date('2026-01-12T08:40:00Z'),
          progress: 15,
          file: 'sat-road-before.jpg',
          drift: 3.1,
          sceneMatch: 96.2,
          goodMatches: 48,
          panDetected: true,
          liveMotion: 86.0,
          visualDelta: 0,
          reliability: 'High',
          decision: 'Verified',
          note: 'Pre-paving gravel base course matched baseline alignment within 3.1 m.',
          challengePrompt: 'Capture 5-second pan across Kheri School junction carriageway corridor.',
        },
        {
          id: 'INSP-RJ-0001-FEB',
          label: 'February Paving',
          stage: 'During',
          date: new Date('2026-02-19T14:20:00Z'),
          progress: 55,
          file: 'field-road-paving.jpg',
          drift: 3.9,
          sceneMatch: 72.5,
          goodMatches: 22,
          panDetected: true,
          liveMotion: 82.4,
          visualDelta: 38.2,
          reliability: 'High',
          decision: 'Verified',
          note: 'Compacted interlocking pavers and drainage kerb visibly laid across Station Road.',
          challengePrompt: 'Capture 5-second left-to-right sweep framing newly laid interlocking blocks & school pole.',
        },
        {
          id: 'INSP-RJ-0001-MAR',
          label: 'March Completion',
          stage: 'After',
          date: new Date('2026-03-22T15:10:00Z'),
          progress: 88,
          file: 'sat-road-after.jpg',
          drift: 2.8,
          sceneMatch: 75.8,
          goodMatches: 25,
          panDetected: true,
          liveMotion: 88.1,
          visualDelta: 26.4,
          reliability: 'High',
          decision: 'Verified',
          note: 'Full finished carriageway wearing course and shoulder finishing visibly confirmed.',
          challengePrompt: 'Capture final 5-second pan framing end-to-end carriageway edges & junction markings.',
        },
      ],
    },
    p4 && {
      project: p4,
      landmarks: [
        'North courtyard neem tree & stone compound wall',
        'Existing primary school block verandah arches',
        'Science wing foundation plinth corner',
      ],
      baselineFile: 'sat-school-before.jpg',
      orbCount: 172,
      inspections: [
        {
          id: 'INSP-RJ-0004-JAN',
          label: 'January Plinth Survey',
          stage: 'Before',
          date: new Date('2026-01-25T10:00:00Z'),
          progress: 10,
          file: 'sat-school-before.jpg',
          drift: 4.9,
          sceneMatch: 95.0,
          goodMatches: 42,
          panDetected: true,
          liveMotion: 83.2,
          visualDelta: 0,
          reliability: 'High',
          decision: 'Verified',
          note: 'Cleared courtyard footprint recorded prior to classroom wing masonry.',
          challengePrompt: 'Capture 5-second pan across courtyard plinth corners & existing school verandah.',
        },
        {
          id: 'INSP-RJ-0004-MAR',
          label: 'March Superstructure',
          stage: 'After',
          date: new Date('2026-03-29T16:15:00Z'),
          progress: 96,
          file: 'field-school-wing.jpg',
          drift: 4.1,
          sceneMatch: 74.6,
          goodMatches: 24,
          panDetected: true,
          liveMotion: 87.0,
          visualDelta: 41.5,
          reliability: 'High',
          decision: 'Verified',
          note: 'Completed masonry facade, glazed classroom windows, and accessibility ramp documented.',
          challengePrompt: 'Capture 5-second left-to-right facade pan showing completed windows, roof slab & ramp.',
        },
      ],
    },
  ].filter(Boolean);

  for (const item of seeds) {
    const baseDataUrl = readSiteDnaAssetAsDataUrl(item.baselineFile);
    if (!baseDataUrl) continue;

    const [lng, lat] = item.project.location?.coordinates || [75.7873, 26.9124];
    const baseSha = sha256OfDataUrl(baseDataUrl);
    const basePhash = phashStubFromDataUrl(baseDataUrl);
    const siteDnaId = `SDNA-${item.project.projectId}`;
    const fingerprintHash = crypto
      .createHash('sha256')
      .update(`${item.project.projectId}|${baseSha}|${basePhash}`)
      .digest('hex');

    await SiteDnaProfile.findOneAndUpdate(
      { projectId: item.project.projectId },
      {
        $set: {
          siteDnaId,
          project: item.project._id,
          projectId: item.project.projectId,
          fingerprintHash,
          orbKeypointsCount: item.orbCount,
          perceptualHash: basePhash,
          sha256: baseSha,
          landmarkFeatures: item.landmarks,
          baselineImages: [
            {
              label: 'Primary SiteDNA Horizon',
              imageUrl: baseDataUrl,
              width: 400,
              height: 300,
              sha256: baseSha,
              perceptualHash: basePhash,
            },
          ],
          baselineMetrics: {
            blurScore: 112.4,
            brightness: 136.0,
            contrast: 52.3,
            edgeDensity: 0.084,
            linearGeometryCount: 24,
            engine: 'ai-service (OpenCV ORB SiteDNA v1)',
          },
          locationSnapshot: {
            latitude: lat,
            longitude: lng,
            boundaryRadiusMeters: 100,
            exactLocation: item.project.exactLocation || '',
          },
          registeredByName: official?.name || 'Department Official',
          registeredBy: official?._id || null,
          version: 1,
          isDemoData: true,
        },
      },
      { upsert: true }
    );

    for (const ins of item.inspections) {
      const capDataUrl = readSiteDnaAssetAsDataUrl(ins.file);
      if (!capDataUrl) continue;
      const capSha = sha256OfDataUrl(capDataUrl);
      const capPhash = phashStubFromDataUrl(capDataUrl);

      await SiteDnaInspection.findOneAndUpdate(
        { inspectionId: ins.id },
        {
          $set: {
            inspectionId: ins.id,
            project: item.project._id,
            projectId: item.project.projectId,
            siteDnaId,
            inspectionLabel: ins.label,
            stage: ins.stage,
            reportedProgress: ins.progress,
            challenge: {
              challengeId: `CHL-${ins.id.slice(-6)}`,
              promptText: ins.challengePrompt,
              panDirection: 'left_to_right',
              targetLandmark: item.landmarks[0],
              issuedAt: ins.date,
            },
            capture: {
              imageUrl: capDataUrl,
              keyframeCount: ins.panDetected ? 5 : 2,
              durationSec: 5,
              sha256: capSha,
              perceptualHash: capPhash,
              latitude: lat + 0.00003,
              longitude: lng + 0.00003,
              gpsDriftMeters: ins.drift,
              deviceSensors: {
                userAgent: 'Nigrani Field Client',
                hasOrientationSensor: ins.panDetected,
                panBetaDeltaDeg: ins.panDetected ? 38.4 : 0.8,
                captureMode: ins.panDetected ? 'live_camera' : 'uploaded_clip',
              },
            },
            aiReport: {
              engine: 'ai-service (OpenCV ORB + Multi-Frame Diff SiteDNA v1)',
              orbKeypointsCount: item.orbCount - 12,
              orbGoodMatches: ins.goodMatches,
              sceneMatchScore: ins.sceneMatch,
              sceneConsistent: ins.sceneMatch >= 28,
              liveMotionScore: ins.liveMotion,
              panDetected: ins.panDetected,
              staticFramesSuspected: !ins.panDetected,
              locationConsistent: ins.drift <= 100,
              visualChangeVsPrevPct: ins.visualDelta,
              ssimScore: ins.visualDelta < 5 ? 0.96 : 0.64,
              blurScore: 108.5,
              brightness: 134.0,
              evidenceReliability: ins.reliability,
              findings: [ins.note],
              caveatNote:
                'Computer vision estimates visual change only; lighting, weather, camera angles, or unseen interior work may affect change scores.',
              diffOverlayDataUrl: '',
            },
            auditorDecision: {
              status: ins.decision,
              note: ins.note,
              reviewedBy: auditor?._id || null,
              reviewedByName: auditor?.name || 'Dr. Sunita Sharma',
              reviewedAt: ins.date,
            },
            submittedBy: official?._id || null,
            submittedByName: official?.name || 'Site Engineer',
            capturedAt: ins.date,
            isDemoData: true,
          },
        },
        { upsert: true }
      );
    }
  }

  if (manageConnection && disconnectDB) {
    await disconnectDB();
  }
}
