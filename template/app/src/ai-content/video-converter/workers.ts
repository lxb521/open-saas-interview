import { type ConvertVideoJob } from 'wasp/server/jobs';
import { logAIOperation } from '../shared/utils';
import { LIMITS, DEFAULTS, VIDEO_RESOLUTIONS } from '../shared/constants';

// ============================================================================
// Video Converter Worker
// Background job that converts HTML animations to video using Puppeteer + FFmpeg
// Runs asynchronously via Wasp Jobs (PgBoss executor)
// ============================================================================

// ============================================================================
// Job: convertVideoJob
// Main entry point for the video conversion background task
// ============================================================================

export const convertVideoJob: ConvertVideoJob<{ taskId: string }, void> =
  async ({ taskId }, context) => {
    const startTime = Date.now();

    // 1. Fetch the task from database (include the associated animation)
    const task = await context.entities.AnimationToVideoTask.findUnique({
      where: { id: taskId },
      include: { animation: true },
    });

    // Guard: task missing or already completed → nothing to do
    if (!task || task.status === 'completed') return;

    // Guard: prevent re-processing a task that is already being processed
    if (task.status === 'processing') {
      console.warn(`Task ${taskId} is already being processed, skipping.`);
      return;
    }

    try {
      // 2. Update status to processing
      await context.entities.AnimationToVideoTask.update({
        where: { id: taskId },
        data: { status: 'processing', startedAt: new Date() },
      });

      // 3. Validate that the associated animation has HTML code
      if (!task.animation?.htmlCode) {
        throw new Error('Associated animation has no HTML code to convert');
      }

      // 4. Capture frames from the HTML animation using Puppeteer
      const framesDir = await captureFrames(task.animation.htmlCode, {
        fps: task.fps ?? DEFAULTS.VIDEO_FPS,
        duration: task.duration ?? DEFAULTS.VIDEO_DURATION,
        resolution: task.resolution ?? DEFAULTS.VIDEO_RESOLUTION,
      });

      // 5. Convert captured frames to video using FFmpeg
      const videoPath = await convertWithFFmpeg(framesDir, {
        format: task.videoFormat ?? DEFAULTS.VIDEO_FORMAT,
        fps: task.fps ?? DEFAULTS.VIDEO_FPS,
        resolution: task.resolution ?? DEFAULTS.VIDEO_RESOLUTION,
      });

      // 6. Upload video to storage (S3 in production, local path for now)
      const videoUrl = await uploadVideo(videoPath, task.userId);

      // 7. Mark task as completed with the resulting video URL
      await context.entities.AnimationToVideoTask.update({
        where: { id: taskId },
        data: {
          status: 'completed',
          videoUrl,
          completedAt: new Date(),
        },
      });

      // 8. Log successful operation for auditing
      await logAIOperation({
        userId: task.userId,
        operation: 'video_convert',
        status: 'success',
        creditsUsed: 0, // Credits are deducted when the task is created
        duration: Date.now() - startTime,
        metadata: {
          taskId,
          animationId: task.animationId,
          format: task.videoFormat,
          resolution: task.resolution,
          fps: task.fps,
          duration: task.duration,
          retryCount: task.retryCount,
        },
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      // 9. Retry logic: re-queue if under the max retry limit
      if (task.retryCount < LIMITS.MAX_VIDEO_RETRIES) {
        const nextRetryCount = task.retryCount + 1;

        await context.entities.AnimationToVideoTask.update({
          where: { id: taskId },
          data: {
            retryCount: nextRetryCount,
            status: 'pending',
            errorMessage: `Attempt ${nextRetryCount} failed: ${errorMessage}`,
          },
        });

        // Exponential backoff: 2s, 4s, 8s between retries
        const backoffMs = DEFAULTS.VIDEO_FPS * 100; // placeholder; real impl uses pg-boss delay
        console.log(
          `Retrying task ${taskId}, attempt ${nextRetryCount}/${LIMITS.MAX_VIDEO_RETRIES} after ${backoffMs}ms`
        );

        // TODO: Re-queue the job via pg-boss with a delay for exponential backoff
        // await context.entities.AnimationToVideoTask.update(...);
        // pgBoss.send('convertVideoJob', { taskId }, { startIn: backoffMs });

      } else {
        // Max retries exceeded → mark as permanently failed
        await context.entities.AnimationToVideoTask.update({
          where: { id: taskId },
          data: {
            status: 'failed',
            errorMessage,
            completedAt: new Date(),
          },
        });
      }

      // 10. Log the failure to AIOperationLog for monitoring & alerting
      await logAIOperation({
        userId: task.userId,
        operation: 'video_convert',
        status: 'failed',
        creditsUsed: 0,
        duration: Date.now() - startTime,
        errorMessage,
        metadata: {
          taskId,
          animationId: task.animationId,
          retryCount: task.retryCount,
          maxRetries: LIMITS.MAX_VIDEO_RETRIES,
          format: task.videoFormat,
          resolution: task.resolution,
        },
      });

      // Re-throw only if max retries exceeded so the job executor records the failure
      if (task.retryCount >= LIMITS.MAX_VIDEO_RETRIES) {
        throw error;
      }
    }
  };

// ============================================================================
// Helper: captureFrames
// Use Puppeteer to render HTML and capture individual frames as PNG images
// ============================================================================

async function captureFrames(
  htmlCode: string,
  options: {
    fps: number;
    duration: number;
    resolution: '720p' | '1080p';
  }
): Promise<string> {
  // TODO: Implement with Puppeteer
  // 1. Launch headless Chrome via Puppeteer
  // 2. Create a new page and set viewport to match resolution
  // 3. Load the HTML content into the page
  // 4. Calculate total frames = fps * duration
  // 5. For each frame:
  //    a. Evaluate requestAnimationFrame or setTimeout in page context
  //    b. Capture a screenshot → save as frame_NNNN.png
  // 6. Return the output directory path containing all frames
  //
  // Example implementation outline:
  //   const browser = await puppeteer.launch({ headless: true });
  //   const page = await browser.newPage();
  //   const { width, height } = VIDEO_RESOLUTIONS[options.resolution];
  //   await page.setViewport({ width, height });
  //   await page.setContent(htmlCode);
  //   const totalFrames = options.fps * options.duration;
  //   const framesDir = path.join(os.tmpdir(), `frames_${Date.now()}`);
  //   await fs.mkdir(framesDir, { recursive: true });
  //   for (let i = 0; i < totalFrames; i++) {
  //     await page.evaluate(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))));
  //     await page.screenshot({ path: path.join(framesDir, `frame_${String(i).padStart(4, '0')}.png`) });
  //   }
  //   await browser.close();
  //   return framesDir;

  const totalFrames = options.fps * options.duration;
  const { width, height } = VIDEO_RESOLUTIONS[options.resolution];

  console.log(
    `[captureFrames] Capturing ${totalFrames} frames at ${width}x${height} (${options.fps}fps × ${options.duration}s)`
  );

  // Mock: return a temporary directory path
  return `/tmp/frames_${Date.now()}`;
}

// ============================================================================
// Helper: convertWithFFmpeg
// Use FFmpeg to stitch captured PNG frames into a video file
// ============================================================================

async function convertWithFFmpeg(
  framesDir: string,
  options: {
    format: 'mp4' | 'webm';
    fps: number;
    resolution: '720p' | '1080p';
  }
): Promise<string> {
  // TODO: Implement with FFmpeg (via fluent-ffmpeg or child_process)
  // 1. Build FFmpeg command:
  //    - Input: framesDir/frame_%04d.png (image sequence)
  //    - Framerate: options.fps
  //    - Resolution: from VIDEO_RESOLUTIONS[options.resolution]
  //    - Codec: libx264 for mp4, libvpx for webm
  //    - Pixel format: yuv420p for maximum compatibility
  //    - Output: /tmp/video_<timestamp>.<format>
  // 2. Execute FFmpeg via child_process or fluent-ffmpeg
  // 3. Verify output file exists and has non-zero size
  // 4. Return the output video file path
  //
  // Example implementation outline:
  //   const { width, height } = VIDEO_RESOLUTIONS[options.resolution];
  //   const outputPath = `/tmp/video_${Date.now()}.${options.format}`;
  //   const codec = options.format === 'mp4' ? 'libx264' : 'libvpx';
  //   await new Promise<void>((resolve, reject) => {
  //     ffmpeg(path.join(framesDir, 'frame_%04d.png'))
  //       .inputFPS(options.fps)
  //       .size(`${width}x${height}`)
  //       .videoCodec(codec)
  //       .outputOptions(['-pix_fmt yuv420p'])
  //       .save(outputPath)
  //       .on('end', () => resolve())
  //       .on('error', (err) => reject(err));
  //   });
  //   return outputPath;

  const { width, height } = VIDEO_RESOLUTIONS[options.resolution];
  const outputPath = `/tmp/video_${Date.now()}.${options.format}`;

  console.log(
    `[convertWithFFmpeg] Converting frames in ${framesDir} → ${outputPath} ` +
    `(${width}x${height}, ${options.fps}fps, ${options.format})`
  );

  // Mock: return a temporary video path
  return outputPath;
}

// ============================================================================
// Helper: uploadVideo
// Upload the rendered video to S3 (or serve locally in development)
// ============================================================================

async function uploadVideo(videoPath: string, userId: string): Promise<string> {
  // TODO: Implement S3 upload using AWS SDK
  // 1. Read the video file from disk
  // 2. Generate a unique key: videos/<userId>/<timestamp>.<ext>
  // 3. Upload to S3 bucket configured in env.VIDEO_STORAGE_BUCKET
  // 4. Return the public/signed URL for the uploaded video
  //
  // Example implementation outline:
  //   const s3 = new S3Client({
  //     region: env.AWS_S3_REGION,
  //     credentials: {
  //       accessKeyId: env.AWS_S3_IAM_ACCESS_KEY,
  //       secretAccessKey: env.AWS_S3_IAM_SECRET_KEY,
  //     },
  //   });
  //   const ext = path.extname(videoPath);
  //   const key = `videos/${userId}/${Date.now()}${ext}`;
  //   const fileStream = fs.createReadStream(videoPath);
  //   await s3.send(new PutObjectCommand({
  //     Bucket: env.VIDEO_STORAGE_BUCKET,
  //     Key: key,
  //     Body: fileStream,
  //     ContentType: VIDEO_FORMATS[options.format],
  //   }));
  //   return `https://${env.VIDEO_STORAGE_BUCKET}.s3.amazonaws.com/${key}`;

  console.log(`[uploadVideo] Uploading ${videoPath} for user ${userId}`);

  // Mock: return a placeholder URL
  return `https://example.com/videos/${userId}/video_${Date.now()}.mp4`;
}
