import { useState } from 'react';
import { useQuery, useAction } from 'wasp/client/operations';
import {
  createVideoConversionTask,
  getVideoTasks,
  cancelVideoTask
} from 'wasp/client/operations';
import { getHtmlAnimations } from 'wasp/client/operations';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../client/components/ui/card';
import { Button } from '../../client/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../client/components/ui/select';
import { Badge } from '../../client/components/ui/badge';
import { Alert, AlertDescription } from '../../client/components/ui/alert';
import { Loader2, Video, Download, XCircle, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { toast } from '../../client/components/ui/use-toast';

// ============================================================================
// Video Converter Page
// UI for converting HTML animations to video
// ============================================================================

export function VideoConverterPage() {
  const [selectedAnimationId, setSelectedAnimationId] = useState<string>('');
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [fps, setFps] = useState<number>(30);
  const [duration, setDuration] = useState<number>(5);
  const [isConverting, setIsConverting] = useState(false);

  // Queries
  const { data: animations, isLoading: isLoadingAnimations } = useQuery(getHtmlAnimations);
  const { data: tasks, isLoading: isLoadingTasks, refetch: refetchTasks } = useQuery(getVideoTasks);
  const cancelTaskAction = useAction(cancelVideoTask);
  const createTaskAction = useAction(createVideoConversionTask);

  // Handle conversion
  const handleConvert = async () => {
    if (!selectedAnimationId) {
      toast({
        title: 'Please select an animation',
        description: 'Choose an animation to convert to video',
        variant: 'destructive',
      });
      return;
    }

    setIsConverting(true);
    try {
      await createTaskAction({
        animationId: selectedAnimationId,
        format,
        resolution,
        fps,
        duration,
      });

      toast({
        title: 'Video conversion started!',
        description: 'Your video is being generated. This may take a few minutes.',
      });

      // Reset form and refresh tasks
      setSelectedAnimationId('');
      refetchTasks();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to start conversion';

      if (errorMessage.includes('402')) {
        toast({
          title: 'Insufficient credits',
          description: 'You need 5 credits to convert a video. Please upgrade your plan.',
          variant: 'destructive',
        });
      } else if (errorMessage.includes('429')) {
        toast({
          title: 'Too many tasks',
          description: 'You have reached the maximum of 3 concurrent video conversions.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Conversion failed',
          description: errorMessage,
          variant: 'destructive',
        });
      }
    } finally {
      setIsConverting(false);
    }
  };

  // Handle cancel
  const handleCancel = async (taskId: string) => {
    try {
      await cancelTaskAction({ taskId });
      toast({
        title: 'Task cancelled',
        description: 'Video conversion task has been cancelled',
      });
      refetchTasks();
    } catch (error) {
      toast({
        title: 'Cancel failed',
        description: error instanceof Error ? error.message : 'Failed to cancel',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">Video Converter</h1>
        <p className="text-muted-foreground text-lg">
          Convert your HTML animations to MP4 or WebM video files
        </p>
      </div>

      {/* Conversion Form */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="h-5 w-5" />
            Convert Animation to Video
          </CardTitle>
          <CardDescription>
            Select an animation and configure video settings (5 credits per conversion)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Animation Selection */}
            <div>
              <label className="text-sm font-medium mb-2 block">Select Animation</label>
              {isLoadingAnimations ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading animations...
                </div>
              ) : !animations || animations.length === 0 ? (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    No animations found. Create an animation first.
                  </AlertDescription>
                </Alert>
              ) : (
                <Select value={selectedAnimationId} onValueChange={setSelectedAnimationId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an animation" />
                  </SelectTrigger>
                  <SelectContent>
                    {animations.map((anim) => (
                      <SelectItem key={anim.id} value={anim.id}>
                        {anim.title} ({new Date(anim.createdAt).toLocaleDateString()})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Video Settings */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {/* Format */}
              <div>
                <label className="text-sm font-medium mb-2 block">Format</label>
                <Select value={format} onValueChange={(v) => setFormat(v as 'mp4' | 'webm')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mp4">MP4</SelectItem>
                    <SelectItem value="webm">WebM</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Resolution */}
              <div>
                <label className="text-sm font-medium mb-2 block">Resolution</label>
                <Select value={resolution} onValueChange={(v) => setResolution(v as '720p' | '1080p')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="720p">720p</SelectItem>
                    <SelectItem value="1080p">1080p</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* FPS */}
              <div>
                <label className="text-sm font-medium mb-2 block">FPS</label>
                <Select value={fps.toString()} onValueChange={(v) => setFps(parseInt(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15</SelectItem>
                    <SelectItem value="24">24</SelectItem>
                    <SelectItem value="30">30</SelectItem>
                    <SelectItem value="60">60</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Duration */}
              <div>
                <label className="text-sm font-medium mb-2 block">Duration (s)</label>
                <Select value={duration.toString()} onValueChange={(v) => setDuration(parseInt(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3s</SelectItem>
                    <SelectItem value="5">5s</SelectItem>
                    <SelectItem value="10">10s</SelectItem>
                    <SelectItem value="15">15s</SelectItem>
                    <SelectItem value="30">30s</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Convert Button */}
            <Button
              onClick={handleConvert}
              disabled={isConverting || !selectedAnimationId}
              className="w-full gap-2"
            >
              {isConverting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Starting conversion...
                </>
              ) : (
                <>
                  <Video className="h-4 w-4" />
                  Start Conversion (5 credits)
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Task History */}
      <Card>
        <CardHeader>
          <CardTitle>Conversion History</CardTitle>
          <CardDescription>
            View your video conversion tasks and download completed videos
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingTasks ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : !tasks || tasks.length === 0 ? (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No conversion tasks yet</p>
              <p className="text-sm text-muted-foreground mt-2">
                Your video conversions will appear here
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onCancel={() => handleCancel(task.id)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// Task Card Component
// Displays a single video conversion task
// ============================================================================

interface TaskCardProps {
  task: {
    id: string;
    status: string;
    videoUrl: string | null;
    videoFormat: string;
    resolution: string;
    fps: number;
    duration: number;
    retryCount: number;
    errorMessage: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    animation: {
      title: string;
    };
  };
  onCancel: () => void;
}

function TaskCard({ task, onCancel }: TaskCardProps) {
  const getStatusIcon = () => {
    switch (task.status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'processing':
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusBadge = () => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      pending: 'outline',
      processing: 'default',
      completed: 'secondary',
      failed: 'destructive',
    };

    return (
      <Badge variant={variants[task.status] || 'outline'} className="gap-1">
        {getStatusIcon()}
        {task.status.charAt(0).toUpperCase() + task.status.slice(1)}
      </Badge>
    );
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h3 className="font-semibold">{task.animation.title}</h3>
              {getStatusBadge()}
              {task.retryCount > 0 && (
                <Badge variant="outline">
                  Retry {task.retryCount}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>{task.videoFormat.toUpperCase()}</span>
              <span>{task.resolution}</span>
              <span>{task.fps} FPS</span>
              <span>{task.duration}s</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Created: {new Date(task.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {task.status === 'completed' && task.videoUrl && (
              <Button size="sm" asChild>
                <a href={task.videoUrl} download className="flex items-center gap-2">
                  <Download className="h-4 w-4" />
                  Download
                </a>
              </Button>
            )}
            {(task.status === 'pending' || task.status === 'processing') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onCancel}
                className="text-destructive hover:text-destructive"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            )}
          </div>
        </div>

        {/* Error message */}
        {task.status === 'failed' && task.errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{task.errorMessage}</AlertDescription>
          </Alert>
        )}

        {/* Progress info */}
        {task.status === 'processing' && task.startedAt && (
          <div className="text-sm text-muted-foreground">
            Processing since: {new Date(task.startedAt).toLocaleString()}
          </div>
        )}

        {task.status === 'completed' && task.completedAt && (
          <div className="text-sm text-muted-foreground">
            Completed: {new Date(task.completedAt).toLocaleString()}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
